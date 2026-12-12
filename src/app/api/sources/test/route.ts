import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { testGitHubMediaSource } from "@/lib/github-media";
import { normalizeGitHubToken, parseSingleGitHubRepo } from "@/lib/media-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  let repoCfg = null;
  let token =
    typeof body.token === "string" ? normalizeGitHubToken(body.token) : undefined;

  if (typeof body.id === "string" && body.id.trim()) {
    const existing = await prisma.mediaSource.findUnique({
      where: { id: body.id.trim() },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "GitHub source not found." },
        { status: 404 }
      );
    }

    const rawRepo =
      typeof body.repoUrl === "string" && body.repoUrl.trim()
        ? body.repoUrl
        : `${existing.owner}/${existing.repo}`;
    const rawBranch =
      typeof body.branch === "string" ? body.branch : existing.branch;

    repoCfg = parseSingleGitHubRepo(rawRepo, rawBranch);
    if (!token && body.clearToken !== true) {
      token = normalizeGitHubToken(existing.token);
    }
  } else {
    const rawRepo = typeof body.repoUrl === "string" ? body.repoUrl : "";
    const rawBranch = typeof body.branch === "string" ? body.branch : "";
    repoCfg = parseSingleGitHubRepo(rawRepo, rawBranch);
  }

  if (!repoCfg) {
    return NextResponse.json(
      { error: "Enter a valid GitHub repo link or slug first." },
      { status: 400 }
    );
  }

  try {
    const summary = await testGitHubMediaSource({
      ...repoCfg,
      token,
    });
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to connect to repository.";
    return NextResponse.json({ ok: false, error: message }, { status: 200 });
  }
}
