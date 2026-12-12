import path from "node:path";
import type { MediaKind } from "./types";

export const AUDIO_MIME_MAP: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".opus": "audio/opus",
  ".wma": "audio/x-ms-wma",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

export const IMAGE_MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
};

export interface ConfiguredGitHubRepo {
  owner: string;
  repo: string;
  branch?: string;
  slug: string;
}

export type ParsedGitHubMediaSegments =
  | {
      type: "tree";
      owner: string;
      repo: string;
      branch: string;
      relativePath: string;
      filename: string;
      kind: MediaKind;
      mimeType: string;
    }
  | {
      type: "release";
      owner: string;
      repo: string;
      assetId: string;
      filename: string;
      kind: MediaKind;
      mimeType: string;
    };

const GITHUB_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

export function getMediaClassification(
  ext: string
): { kind: MediaKind; mimeType: string } | null {
  const lower = ext.toLowerCase();
  if (AUDIO_MIME_MAP[lower]) {
    return { kind: "audio", mimeType: AUDIO_MIME_MAP[lower] };
  }
  if (IMAGE_MIME_MAP[lower]) {
    return { kind: "image", mimeType: IMAGE_MIME_MAP[lower] };
  }
  return null;
}

export function encodePathSegments(relativePosixPath: string): string {
  return relativePosixPath
    .split("/")
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

export function formatDisplayTitle(filename: string, kind: MediaKind): string {
  const ext = path.posix.extname(filename);
  let base = filename.slice(0, filename.length - ext.length);
  if (kind === "audio") {
    base = base.replace(/^\[iSongs\.info\]\s*/i, "").trim();
  }
  return base || filename;
}

export function decodeSafePathSegments(rawSegments: string[]): string[] | null {
  if (!Array.isArray(rawSegments) || rawSegments.length === 0) {
    return null;
  }

  const decodedSegments: string[] = [];
  for (const segment of rawSegments) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      decoded = segment;
    }

    if (
      !decoded ||
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("\0") ||
      decoded.includes("/") ||
      decoded.includes("\\")
    ) {
      return null;
    }

    decodedSegments.push(decoded);
  }

  return decodedSegments;
}

export function hasHiddenPathSegment(posixPath: string): boolean {
  return posixPath
    .split("/")
    .some((segment) => segment === "." || segment === ".." || segment.startsWith("."));
}

function isSafeRepoIdentifier(value: string): boolean {
  return (
    Boolean(value) &&
    value !== "." &&
    value !== ".." &&
    GITHUB_SEGMENT_RE.test(value)
  );
}

/**
 * Parses MEDIA_REPOS entries like:
 *   "owner/repo, owner/repo2@main, https://github.com/owner/repo3.git"
 */
export function parseMediaReposConfig(raw?: string | null): ConfiguredGitHubRepo[] {
  if (!raw || !raw.trim()) return [];

  const unwrapped = raw.trim().replace(/^["']+|["']+$/g, "");
  const entries = unwrapped
    .split(/[,;\n\r]+/)
    .map((s) => s.trim().replace(/^["']+|["']+$/g, "").trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const repos: ConfiguredGitHubRepo[] = [];

  for (const entry of entries) {
    let cleaned = entry;
    let branch: string | undefined;

    const atIdx = cleaned.lastIndexOf("@");
    if (atIdx > 0) {
      const candidateBranch = cleaned.slice(atIdx + 1).trim();
      const prefix = cleaned.slice(0, atIdx).trim();
      if (candidateBranch && !candidateBranch.includes("/")) {
        branch = candidateBranch;
        cleaned = prefix;
      }
    }

    cleaned = cleaned
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/^github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/^\/+|\/+$/g, "");

    const parts = cleaned.split("/").filter(Boolean);
    if (parts.length !== 2) continue;

    const [owner, repo] = parts;
    if (!isSafeRepoIdentifier(owner) || !isSafeRepoIdentifier(repo)) continue;

    const slug = `${owner}/${repo}`;
    const dedupeKey = `${slug.toLowerCase()}@${(branch ?? "").toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    repos.push({
      owner,
      repo,
      branch: branch || undefined,
      slug,
    });
  }

  return repos;
}

/**
 * Parses `/api/media/stream/gh/<owner>/<repo>/tree/<branch>/...path`
 * or `/api/media/stream/gh/<owner>/<repo>/release/<assetId>/<filename>`.
 * Rejects any repo not present in `allowedRepos`.
 */
export function parseGitHubMediaSegments(
  decodedSegments: string[],
  allowedRepos: ConfiguredGitHubRepo[]
): ParsedGitHubMediaSegments | null {
  if (decodedSegments[0] !== "gh" || decodedSegments.length < 6) {
    return null;
  }

  const [, rawOwner, rawRepo, mode] = decodedSegments;
  const matchedRepo = allowedRepos.find(
    (item) =>
      item.owner.toLowerCase() === rawOwner.toLowerCase() &&
      item.repo.toLowerCase() === rawRepo.toLowerCase()
  );
  if (!matchedRepo) {
    return null;
  }

  if (mode === "tree") {
    const branch = decodedSegments[4];
    const fileSegments = decodedSegments.slice(5);
    if (
      !branch ||
      branch.startsWith(".") ||
      fileSegments.length === 0 ||
      fileSegments.some((seg) => seg.startsWith("."))
    ) {
      return null;
    }

    const relativePath = fileSegments.join("/");
    const filename = fileSegments[fileSegments.length - 1];
    const classified = getMediaClassification(path.posix.extname(filename));
    if (!classified) {
      return null;
    }

    return {
      type: "tree",
      owner: matchedRepo.owner,
      repo: matchedRepo.repo,
      branch,
      relativePath,
      filename,
      kind: classified.kind,
      mimeType: classified.mimeType,
    };
  }

  if (mode === "release") {
    if (decodedSegments.length !== 6) {
      return null;
    }
    const assetId = decodedSegments[4];
    const filename = decodedSegments[5];
    if (!/^\d+$/.test(assetId) || !filename || filename.startsWith(".")) {
      return null;
    }
    const classified = getMediaClassification(path.posix.extname(filename));
    if (!classified) {
      return null;
    }

    return {
      type: "release",
      owner: matchedRepo.owner,
      repo: matchedRepo.repo,
      assetId,
      filename,
      kind: classified.kind,
      mimeType: classified.mimeType,
    };
  }

  return null;
}

export function parseByteRange(
  rangeHeader: string | null,
  fileSize: number
): { start: number; end: number } | "invalid" | null {
  if (!rangeHeader) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return "invalid";

  const [, rawStart, rawEnd] = match;
  if (rawStart === "" && rawEnd === "") return "invalid";

  let start: number;
  let end: number;

  if (rawStart === "") {
    const suffixLength = Number(rawEnd);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return "invalid";
    start = Math.max(0, fileSize - suffixLength);
    end = fileSize - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd === "" ? fileSize - 1 : Number(rawEnd);
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end < start ||
      start >= fileSize
    ) {
      return "invalid";
    }
    end = Math.min(end, fileSize - 1);
  }

  return { start, end };
}

/**
 * Slices a full-file Web ReadableStream down to inclusive byte range [start, end].
 * Used as a fallback if an upstream server ignores Range and responds with 200 OK.
 */
export function sliceWebStream(
  upstream: ReadableStream<Uint8Array>,
  start: number,
  end: number
): ReadableStream<Uint8Array> {
  const reader = upstream.getReader();
  let offset = 0;
  let done = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (done) return;

      while (true) {
        const result = await reader.read();
        if (result.done) {
          done = true;
          controller.close();
          return;
        }

        const chunk = result.value;
        const chunkStart = offset;
        const chunkEnd = offset + chunk.byteLength - 1;
        offset += chunk.byteLength;

        if (chunkEnd < start) {
          continue;
        }

        if (chunkStart > end) {
          done = true;
          await reader.cancel();
          controller.close();
          return;
        }

        const sliceFrom = Math.max(0, start - chunkStart);
        const sliceTo = Math.min(chunk.byteLength, end - chunkStart + 1);
        controller.enqueue(chunk.subarray(sliceFrom, sliceTo));

        if (chunkEnd >= end) {
          done = true;
          await reader.cancel();
          controller.close();
          return;
        }

        return;
      }
    },
    async cancel() {
      done = true;
      await reader.cancel();
    },
  });
}
