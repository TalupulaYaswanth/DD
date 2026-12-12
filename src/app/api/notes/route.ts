import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const notes = await prisma.note.findMany({
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
  });

  return NextResponse.json({ notes });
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

  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 160)
      : "Untitled Note";
  const content = typeof body.content === "string" ? body.content : "";
  const tags =
    typeof body.tags === "string" ? body.tags.trim().slice(0, 120) : "";
  const isPinned = Boolean(body.isPinned);

  const note = await prisma.note.create({
    data: {
      title,
      content,
      tags,
      isPinned,
      ownerEmail: auth.email,
    },
  });

  return NextResponse.json({ note }, { status: 201 });
}
