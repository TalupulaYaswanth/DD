import path from "node:path";
import type { MediaItem } from "./types";
import {
  type ConfiguredGitHubRepo,
  encodePathSegments,
  formatDisplayTitle,
  getMediaClassification,
  hasHiddenPathSegment,
  parseGitHubMediaSegments,
  parseMediaReposConfig,
  sliceWebStream,
} from "./media-utils";

const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_RAW_BASE = "https://raw.githubusercontent.com";
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;

interface GitHubRepoApiResponse {
  default_branch?: string;
}

interface GitHubTreeEntry {
  path?: string;
  type?: string;
  size?: number;
}

interface GitHubTreeApiResponse {
  tree?: GitHubTreeEntry[];
  truncated?: boolean;
}

interface GitHubReleaseAsset {
  id: number;
  name: string;
  size: number;
  updated_at?: string;
}

interface GitHubRelease {
  tag_name?: string;
  name?: string;
  published_at?: string;
  created_at?: string;
  assets?: GitHubReleaseAsset[];
}

export interface ResolvedGitHubMediaFile {
  source: "github";
  githubType: "tree" | "release";
  owner: string;
  repo: string;
  branch?: string;
  relativePath?: string;
  assetId?: string;
  filename: string;
  mimeType: string;
  kind: "audio" | "image";
  sizeBytes: number;
}

interface LibraryCacheEntry {
  configKey: string;
  expiresAt: number;
  songs: MediaItem[];
  photos: MediaItem[];
  mediaFolderName: string;
}

let libraryCache: LibraryCacheEntry | null = null;
const treeSizeCache = new Map<string, number>();
const releaseAssetCache = new Map<string, { sizeBytes: number; name: string }>();

function getCacheTtlMs(): number {
  const raw = process.env.MEDIA_CACHE_TTL_MS?.trim();
  if (!raw) return DEFAULT_CACHE_TTL_MS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_CACHE_TTL_MS;
}

export function getConfiguredGitHubRepos(): ConfiguredGitHubRepo[] {
  return parseMediaReposConfig(process.env.MEDIA_REPOS);
}

export function isGitHubMediaConfigured(): boolean {
  return getConfiguredGitHubRepos().length > 0;
}

function getGitHubToken(): string | undefined {
  const raw = process.env.GITHUB_TOKEN?.trim();
  if (!raw) return undefined;
  const unwrapped = raw
    .replace(/^["']+|["']+$/g, "")
    .replace(/^(Bearer|token)\s+/i, "")
    .trim();
  return unwrapped || undefined;
}

function buildGitHubApiHeaders(accept = "application/vnd.github+json"): HeadersInit {
  const headers: Record<string, string> = {
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "song-lp-dashboard",
  };
  const token = getGitHubToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function buildRawUrl(
  owner: string,
  repo: string,
  branch: string,
  relativePath: string
): string {
  return `${GITHUB_RAW_BASE}/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodePathSegments(relativePath)}`;
}

async function resolveDefaultBranch(repoCfg: ConfiguredGitHubRepo): Promise<string> {
  if (repoCfg.branch) return repoCfg.branch;

  const res = await fetch(
    `${GITHUB_API_BASE}/repos/${encodeURIComponent(repoCfg.owner)}/${encodeURIComponent(repoCfg.repo)}`,
    { headers: buildGitHubApiHeaders(), cache: "no-store" }
  );

  if (!res.ok) {
    const tokenHint =
      res.status === 404 && !getGitHubToken()
        ? " (private repos require GITHUB_TOKEN)"
        : "";
    throw new Error(
      `GitHub repo lookup failed for ${repoCfg.slug} (${res.status})${tokenHint}.`
    );
  }

  const data = (await res.json()) as GitHubRepoApiResponse;
  return data.default_branch || "main";
}

async function fetchRepoReleases(
  repoCfg: ConfiguredGitHubRepo
): Promise<{ songs: MediaItem[]; photos: MediaItem[] }> {
  const songs: MediaItem[] = [];
  const photos: MediaItem[] = [];

  const res = await fetch(
    `${GITHUB_API_BASE}/repos/${encodeURIComponent(repoCfg.owner)}/${encodeURIComponent(repoCfg.repo)}/releases?per_page=20`,
    { headers: buildGitHubApiHeaders(), cache: "no-store" }
  );

  if (!res.ok) {
    return { songs, photos };
  }

  const releases = (await res.json()) as GitHubRelease[];
  if (!Array.isArray(releases)) {
    return { songs, photos };
  }

  for (const release of releases) {
    const tag = release.tag_name || release.name || "Assets";
    const assets = Array.isArray(release.assets) ? release.assets : [];

    for (const asset of assets) {
      if (!asset?.id || !asset?.name || asset.name.startsWith(".")) continue;

      const ext = path.posix.extname(asset.name).toLowerCase();
      const classified = getMediaClassification(ext);
      if (!classified) continue;

      releaseAssetCache.set(`${repoCfg.slug}:${asset.id}`, {
        sizeBytes: asset.size,
        name: asset.name,
      });

      const ghSegmentPath = `gh/${encodeURIComponent(repoCfg.owner)}/${encodeURIComponent(repoCfg.repo)}/release/${asset.id}/${encodeURIComponent(asset.name)}`;
      const relativePath = `${repoCfg.slug}/releases/${tag}/${asset.name}`;
      const modifiedAt =
        asset.updated_at ||
        release.published_at ||
        release.created_at ||
        new Date(0).toISOString();

      const item: MediaItem = {
        id: Buffer.from(relativePath, "utf8").toString("base64url"),
        name: asset.name,
        displayName: formatDisplayTitle(asset.name, classified.kind),
        relativePath,
        folder: `Releases/${tag}`,
        extension: ext.replace(".", "").toUpperCase(),
        kind: classified.kind,
        mimeType: classified.mimeType,
        sizeBytes: asset.size,
        modifiedAt,
        streamUrl: `/api/media/stream/${ghSegmentPath}`,
        downloadUrl: `/api/media/download/${ghSegmentPath}`,
      };

      if (classified.kind === "audio") {
        songs.push(item);
      } else {
        photos.push(item);
      }
    }
  }

  return { songs, photos };
}

async function scanSingleGitHubRepo(
  repoCfg: ConfiguredGitHubRepo
): Promise<{ songs: MediaItem[]; photos: MediaItem[] }> {
  const songs: MediaItem[] = [];
  const photos: MediaItem[] = [];

  const branch = await resolveDefaultBranch(repoCfg);
  const treeRes = await fetch(
    `${GITHUB_API_BASE}/repos/${encodeURIComponent(repoCfg.owner)}/${encodeURIComponent(repoCfg.repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers: buildGitHubApiHeaders(), cache: "no-store" }
  );

  // 409 means empty repository (no commits yet); still check releases.
  if (treeRes.ok) {
    const treeData = (await treeRes.json()) as GitHubTreeApiResponse;
    if (treeData.truncated) {
      console.warn(
        `[github-media] Git tree for ${repoCfg.slug}@${branch} was truncated by GitHub API.`
      );
    }

    const entries = Array.isArray(treeData.tree) ? treeData.tree : [];
    const fallbackModifiedAt = new Date().toISOString();

    for (const entry of entries) {
      if (entry.type !== "blob" || !entry.path) continue;
      if (hasHiddenPathSegment(entry.path)) continue;

      const ext = path.posix.extname(entry.path).toLowerCase();
      const classified = getMediaClassification(ext);
      if (!classified) continue;

      const filename = path.posix.basename(entry.path);
      const dirPosix = path.posix.dirname(entry.path);
      const sizeBytes = typeof entry.size === "number" ? entry.size : 0;

      treeSizeCache.set(
        `${repoCfg.slug}@${branch}:${entry.path}`,
        sizeBytes
      );

      const ghUrlPath = `gh/${encodeURIComponent(repoCfg.owner)}/${encodeURIComponent(repoCfg.repo)}/tree/${encodeURIComponent(branch)}/${encodePathSegments(entry.path)}`;
      const uniqueRelativePath = `${repoCfg.slug}/${entry.path}`;

      const item: MediaItem = {
        id: Buffer.from(uniqueRelativePath, "utf8").toString("base64url"),
        name: filename,
        displayName: formatDisplayTitle(filename, classified.kind),
        relativePath: uniqueRelativePath,
        folder: dirPosix === "." ? "Root" : dirPosix,
        extension: ext.replace(".", "").toUpperCase(),
        kind: classified.kind,
        mimeType: classified.mimeType,
        sizeBytes,
        modifiedAt: fallbackModifiedAt,
        streamUrl: `/api/media/stream/${ghUrlPath}`,
        downloadUrl: `/api/media/download/${ghUrlPath}`,
      };

      if (classified.kind === "audio") {
        songs.push(item);
      } else {
        photos.push(item);
      }
    }
  } else if (treeRes.status !== 409) {
    throw new Error(
      `GitHub tree fetch failed for ${repoCfg.slug}@${branch} (${treeRes.status}).`
    );
  }

  const releaseMedia = await fetchRepoReleases(repoCfg);
  songs.push(...releaseMedia.songs);
  photos.push(...releaseMedia.photos);

  return { songs, photos };
}

export async function scanGitHubMediaLibrary(): Promise<{
  songs: MediaItem[];
  photos: MediaItem[];
  mediaFolderName: string;
}> {
  const repos = getConfiguredGitHubRepos();
  const configKey = `${process.env.MEDIA_REPOS ?? ""}|${Boolean(getGitHubToken())}`;
  const ttlMs = getCacheTtlMs();

  if (
    libraryCache &&
    libraryCache.configKey === configKey &&
    Date.now() < libraryCache.expiresAt
  ) {
    return {
      songs: libraryCache.songs,
      photos: libraryCache.photos,
      mediaFolderName: libraryCache.mediaFolderName,
    };
  }

  const results = await Promise.allSettled(repos.map(scanSingleGitHubRepo));
  const songs: MediaItem[] = [];
  const photos: MediaItem[] = [];
  const errors: string[] = [];

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result.status === "fulfilled") {
      songs.push(...result.value.songs);
      photos.push(...result.value.photos);
    } else {
      const msg =
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason);
      errors.push(`${repos[i].slug}: ${msg}`);
      console.error(`[github-media] Failed to scan ${repos[i].slug}:`, msg);
    }
  }

  if (errors.length === repos.length) {
    throw new Error(`Unable to load GitHub media repos: ${errors.join("; ")}`);
  }

  songs.sort((a, b) => a.displayName.localeCompare(b.displayName));
  photos.sort((a, b) => a.name.localeCompare(b.name));

  const mediaFolderName =
    repos.length === 1 ? repos[0].slug : `${repos.length} GitHub repos`;

  libraryCache = {
    configKey,
    expiresAt: Date.now() + ttlMs,
    songs,
    photos,
    mediaFolderName,
  };

  return { songs, photos, mediaFolderName };
}

export async function resolveGitHubMediaFile(
  decodedSegments: string[]
): Promise<ResolvedGitHubMediaFile | null> {
  const repos = getConfiguredGitHubRepos();
  if (repos.length === 0) return null;

  const parsed = parseGitHubMediaSegments(decodedSegments, repos);
  if (!parsed) return null;

  const slug = `${parsed.owner}/${parsed.repo}`;

  if (parsed.type === "tree") {
    const cacheKey = `${slug}@${parsed.branch}:${parsed.relativePath}`;
    let sizeBytes = treeSizeCache.get(cacheKey);

    if (sizeBytes === undefined) {
      // Warm cache from Git Tree API first so we get exact uncompressed blob sizes.
      try {
        await scanGitHubMediaLibrary();
        sizeBytes = treeSizeCache.get(cacheKey);
      } catch {
        // Fall through to direct HEAD probe.
      }
    }

    if (sizeBytes === undefined) {
      const rawUrl = buildRawUrl(
        parsed.owner,
        parsed.repo,
        parsed.branch,
        parsed.relativePath
      );
      const token = getGitHubToken();
      const headRes = await fetch(rawUrl, {
        method: "HEAD",
        headers: {
          "User-Agent": "song-lp-dashboard",
          "Accept-Encoding": "identity",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        cache: "no-store",
      });

      if (!headRes.ok) {
        return null;
      }

      const contentLength = Number(headRes.headers.get("content-length") ?? "0");
      sizeBytes = Number.isFinite(contentLength) ? contentLength : 0;
      treeSizeCache.set(cacheKey, sizeBytes);
    }

    return {
      source: "github",
      githubType: "tree",
      owner: parsed.owner,
      repo: parsed.repo,
      branch: parsed.branch,
      relativePath: parsed.relativePath,
      filename: parsed.filename,
      mimeType: parsed.mimeType,
      kind: parsed.kind,
      sizeBytes,
    };
  }

  // Release asset
  const assetKey = `${slug}:${parsed.assetId}`;
  let cachedAsset = releaseAssetCache.get(assetKey);

  if (!cachedAsset) {
    try {
      await scanGitHubMediaLibrary();
      cachedAsset = releaseAssetCache.get(assetKey);
    } catch {
      // Fall through to direct asset metadata lookup.
    }
  }

  if (!cachedAsset) {
    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/releases/assets/${parsed.assetId}`,
      { headers: buildGitHubApiHeaders(), cache: "no-store" }
    );
    if (!res.ok) return null;

    const assetData = (await res.json()) as Partial<GitHubReleaseAsset>;
    if (!assetData.name || typeof assetData.size !== "number") return null;

    cachedAsset = { sizeBytes: assetData.size, name: assetData.name };
    releaseAssetCache.set(assetKey, cachedAsset);
  }

  if (cachedAsset.name !== parsed.filename) {
    return null;
  }

  return {
    source: "github",
    githubType: "release",
    owner: parsed.owner,
    repo: parsed.repo,
    assetId: parsed.assetId,
    filename: parsed.filename,
    mimeType: parsed.mimeType,
    kind: parsed.kind,
    sizeBytes: cachedAsset.sizeBytes,
  };
}

export interface OpenedMediaStream {
  stream: ReadableStream<Uint8Array>;
  start?: number;
  end?: number;
  contentLength: number;
}

export async function openGitHubMediaStream(
  file: ResolvedGitHubMediaFile,
  range?: { start: number; end: number }
): Promise<OpenedMediaStream> {
  const token = getGitHubToken();
  const rangeHeader = range ? `bytes=${range.start}-${range.end}` : undefined;

  let res: Response;

  if (file.githubType === "tree") {
    if (!file.branch || !file.relativePath) {
      throw new Error("Invalid GitHub tree media descriptor.");
    }
    const rawUrl = buildRawUrl(
      file.owner,
      file.repo,
      file.branch,
      file.relativePath
    );
    res = await fetch(rawUrl, {
      headers: {
        "User-Agent": "song-lp-dashboard",
        "Accept-Encoding": "identity",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(rangeHeader ? { Range: rangeHeader } : {}),
      },
      cache: "no-store",
    });
  } else {
    if (!file.assetId) {
      throw new Error("Invalid GitHub release media descriptor.");
    }
    const assetApiUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(file.owner)}/${encodeURIComponent(file.repo)}/releases/assets/${file.assetId}`;
    const initialRes = await fetch(assetApiUrl, {
      headers: {
        ...buildGitHubApiHeaders("application/octet-stream"),
        ...(rangeHeader ? { Range: rangeHeader } : {}),
      },
      redirect: "manual",
      cache: "no-store",
    });

    const signedUrl = initialRes.headers.get("location");
    if (initialRes.status >= 300 && initialRes.status < 400 && signedUrl) {
      // Omit Authorization on the redirected signed CDN URL so presigned auth is not rejected.
      res = await fetch(signedUrl, {
        headers: rangeHeader ? { Range: rangeHeader } : undefined,
        cache: "no-store",
      });
    } else {
      res = initialRes;
    }
  }

  if (!res.ok || !res.body) {
    throw new Error(`Upstream GitHub media fetch failed (${res.status}).`);
  }

  if (range) {
    if (res.status === 200) {
      return {
        stream: sliceWebStream(res.body, range.start, range.end),
        start: range.start,
        end: range.end,
        contentLength: range.end - range.start + 1,
      };
    }

    // If upstream returned 206, respect its exact Content-Range bounds so Content-Length matches.
    const upstreamRange = res.headers.get("content-range");
    const match = upstreamRange
      ? /^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i.exec(upstreamRange.trim())
      : null;
    if (match) {
      const uStart = Number(match[1]);
      const uEnd = Number(match[2]);
      if (Number.isFinite(uStart) && Number.isFinite(uEnd) && uEnd >= uStart) {
        return {
          stream: res.body,
          start: uStart,
          end: uEnd,
          contentLength: uEnd - uStart + 1,
        };
      }
    }

    return {
      stream: res.body,
      start: range.start,
      end: range.end,
      contentLength: range.end - range.start + 1,
    };
  }

  const upstreamLength = Number(res.headers.get("content-length") ?? "0");
  return {
    stream: res.body,
    contentLength:
      Number.isFinite(upstreamLength) && upstreamLength > 0
        ? upstreamLength
        : file.sizeBytes,
  };
}
