import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invalidateGitHubMediaCache } from "@/lib/github-media";
import { normalizeGitHubToken, parseSingleGitHubRepo } from "@/lib/media-utils";
import { toMediaSourceDto } from "@/lib/media-sources-dto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.mediaSource.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "GitHub source not found." },
      { status: 404 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  let nextOwner = existing.owner;
  let nextRepo = existing.repo;
  let nextBranch =
    typeof body.branch === "string" ? body.branch.trim() : existing.branch;

  if (typeof body.repoUrl === "string" && body.repoUrl.trim()) {
    const parsed = parseSingleGitHubRepo(body.repoUrl, nextBranch);
    if (!parsed) {
      return NextResponse.json(
        {
          error:
            "Enter a valid GitHub repo link or slug (e.g. https://github.com/owner/repo or owner/repo).",
        },
        { status: 400 }
      );
    }
    nextOwner = parsed.owner;
    nextRepo = parsed.repo;
    nextBranch = parsed.branch ?? "";
  }

  const nextFolderLabel =
    typeof body.folderLabel === "string"
      ? body.folderLabel.trim().slice(0, 80)
      : existing.folderLabel;
  if (!nextFolderLabel) {
    return NextResponse.json(
      { error: "Folder name to show is required (max 80 chars)." },
      { status: 400 }
    );
  }

  let nextToken = existing.token;
  if (body.clearToken === true) {
    nextToken = "";
  } else if (typeof body.token === "string" && body.token.trim()) {
    nextToken = normalizeGitHubToken(body.token) ?? "";
  }

  const nextEnabled =
    typeof body.enabled === "boolean" ? body.enabled : existing.enabled;

  const otherSources = await prisma.mediaSource.findMany({
    where: { NOT: { id } },
    select: { owner: true, repo: true },
  });
  const conflict = otherSources.find(
    (s) =>
      s.owner.toLowerCase() === nextOwner.toLowerCase() &&
      s.repo.toLowerCase() === nextRepo.toLowerCase()
  );
  if (conflict) {
    return NextResponse.json(
      { error: `${nextOwner}/${nextRepo} is already configured.` },
      { status: 409 }
    );
  }

  const updated = await prisma.mediaSource.update({
    where: { id },
    data: {
      owner: nextOwner,
      repo: nextRepo,
      branch: nextBranch,
      folderLabel: nextFolderLabel,
      token: nextToken,
      enabled: nextEnabled,
    },
  });

  invalidateGitHubMediaCache();

  return NextResponse.json({ source: toMediaSourceDto(updated) });
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.mediaSource.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "GitHub source not found." },
      { status: 404 }
    );
  }

  await prisma.mediaSource.delete({ where: { id } });
  invalidateGitHubMediaCache();

  return NextResponse.json({ deleted: true, id });
}
