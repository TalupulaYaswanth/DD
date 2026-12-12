import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET() {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const links = await prisma.vaultLink.findMany({
    orderBy: [{ updatedAt: "desc" }],
  });

  return NextResponse.json({ links });
}

export async function POST(req: NextRequest) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const url = typeof body.url === "string" ? body.url.trim() : "";
  const category =
    typeof body.category === "string" && body.category.trim()
      ? body.category.trim().slice(0, 50)
      : "General";
  const description =
    typeof body.description === "string" ? body.description.trim().slice(0, 500) : "";

  if (!name || name.length > 140) {
    return NextResponse.json(
      { error: "Resource name is required (max 140 chars)." },
      { status: 400 }
    );
  }

  if (!url || !isSafeHttpUrl(url)) {
    return NextResponse.json(
      { error: "A valid http:// or https:// URL is required." },
      { status: 400 }
    );
  }

  const created = await prisma.vaultLink.create({
    data: {
      name,
      url,
      category,
      description,
      ownerEmail: auth.email,
    },
  });

  return NextResponse.json({ link: created }, { status: 201 });
}
