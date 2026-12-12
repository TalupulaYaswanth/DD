import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const existing = await prisma.vaultLink.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Link not found." }, { status: 404 });
  }

  const nextName =
    typeof body.name === "string" ? body.name.trim() : existing.name;
  const nextUrl = typeof body.url === "string" ? body.url.trim() : existing.url;
  const nextCategory =
    typeof body.category === "string"
      ? body.category.trim().slice(0, 50) || "General"
      : existing.category;
  const nextDescription =
    typeof body.description === "string"
      ? body.description.trim().slice(0, 500)
      : existing.description;

  if (!nextName || nextName.length > 140) {
    return NextResponse.json(
      { error: "Resource name is required (max 140 chars)." },
      { status: 400 }
    );
  }
  if (!nextUrl || !isSafeHttpUrl(nextUrl)) {
    return NextResponse.json(
      { error: "A valid http:// or https:// URL is required." },
      { status: 400 }
    );
  }

  const updated = await prisma.vaultLink.update({
    where: { id },
    data: {
      name: nextName,
      url: nextUrl,
      category: nextCategory,
      description: nextDescription,
    },
  });

  return NextResponse.json({ link: updated });
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.vaultLink.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Link not found." }, { status: 404 });
  }

  await prisma.vaultLink.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}
