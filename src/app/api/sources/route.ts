import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invalidateGitHubMediaCache } from "@/lib/github-media";
import { normalizeGitHubToken, parseSingleGitHubRepo } from "@/lib/media-utils";
import { toMediaSourceDto } from "@/lib/media-sources-dto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const sources = await prisma.mediaSource.findMany({
    orderBy: [{ createdAt: "asc" }],
  });

  return NextResponse.json({
    sources: sources.map(toMediaSourceDto),
    hasEnvToken: Boolean(normalizeGitHubToken(process.env.GITHUB_TOKEN)),
  });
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

  const rawRepo = typeof body.repoUrl === "string" ? body.repoUrl : "";
  const rawBranch = typeof body.branch === "string" ? body.branch : "";
  const parsed = parseSingleGitHubRepo(rawRepo, rawBranch);

  if (!parsed) {
    return NextResponse.json(
      {
        error:
          "Enter a valid GitHub repo link or slug (e.g. https://github.com/owner/repo or owner/repo).",
      },
      { status: 400 }
    );
  }

  const folderLabel =
    typeof body.folderLabel === "string" ? body.folderLabel.trim().slice(0, 80) : "";
  if (!folderLabel) {
    return NextResponse.json(
      { error: "Folder name to show is required (max 80 chars)." },
      { status: 400 }
    );
  }

  const token =
    typeof body.token === "string"
      ? normalizeGitHubToken(body.token) ?? ""
      : "";
  const enabled = typeof body.enabled === "boolean" ? body.enabled : true;

  const existingList = await prisma.mediaSource.findMany({
    select: { owner: true, repo: true },
  });
  const duplicate = existingList.find(
    (s) =>
      s.owner.toLowerCase() === parsed.owner.toLowerCase() &&
      s.repo.toLowerCase() === parsed.repo.toLowerCase()
  );
  if (duplicate) {
    return NextResponse.json(
      {
        error: `${parsed.slug} is already added. Edit the existing entry instead.`,
      },
      { status: 409 }
    );
  }

  const created = await prisma.mediaSource.create({
    data: {
      owner: parsed.owner,
      repo: parsed.repo,
      branch: parsed.branch ?? "",
      folderLabel,
      token,
      enabled,
      ownerEmail: auth.email,
    },
  });

  invalidateGitHubMediaCache();

  return NextResponse.json(
    { source: toMediaSourceDto(created) },
    { status: 201 }
  );
}
