import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.note.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const title =
    typeof body.title === "string"
      ? body.title.trim().slice(0, 160) || "Untitled Note"
      : existing.title;
  const content =
    typeof body.content === "string" ? body.content : existing.content;
  const tags =
    typeof body.tags === "string" ? body.tags.trim().slice(0, 120) : existing.tags;
  const isPinned =
    typeof body.isPinned === "boolean" ? body.isPinned : existing.isPinned;

  const note = await prisma.note.update({
    where: { id },
    data: { title, content, tags, isPinned },
  });

  return NextResponse.json({ note });
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.note.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  await prisma.note.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}
