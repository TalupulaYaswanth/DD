import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { MediaItem, MediaKind } from "./types";
import {
  decodeSafePathSegments,
  encodePathSegments,
  formatDisplayTitle,
  getMediaClassification,
  parseByteRange,
} from "./media-utils";
import {
  isGitHubMediaConfigured,
  type OpenedMediaStream,
  openGitHubMediaStream,
  type ResolvedGitHubMediaFile,
  resolveGitHubMediaFile,
  scanGitHubMediaLibrary,
} from "./github-media";

export { encodePathSegments, getMediaClassification, parseByteRange };

export interface ResolvedLocalMediaFile {
  source: "local";
  absolutePath: string;
  filename: string;
  mimeType: string;
  kind: MediaKind;
  sizeBytes: number;
}

export type ResolvedMediaFile =
  | ResolvedLocalMediaFile
  | ResolvedGitHubMediaFile;

export function getMediaRoot(): string {
  const cwd = process.cwd();
  const configured = process.env.MEDIA_ROOT?.trim();

  let candidate: string;
  if (configured) {
    candidate = path.isAbsolute(configured)
      ? path.resolve(configured)
      : path.resolve(cwd, configured);
  } else {
    const songsLp = path.join(cwd, "songs_lp");
    const songLp = path.join(cwd, "song_lp");
    if (fs.existsSync(songsLp)) {
      candidate = path.resolve(songsLp);
    } else if (fs.existsSync(songLp)) {
      candidate = path.resolve(songLp);
    } else {
      candidate = path.resolve(songsLp);
    }
  }

  // Enforce strict rule: media root must NEVER reside inside /public
  const publicDir = path.resolve(cwd, "public");
  const publicWithSep = publicDir.endsWith(path.sep)
    ? publicDir
    : publicDir + path.sep;
  if (candidate === publicDir || candidate.startsWith(publicWithSep)) {
    throw new Error(
      "Security violation: MEDIA_ROOT must reside outside the public directory."
    );
  }

  return candidate;
}

async function walkMediaDirectory(
  currentDir: string,
  rootDir: string,
  songs: MediaItem[],
  photos: MediaItem[]
): Promise<void> {
  let entries: fs.Dirent[];
  try {
    entries = await fsp.readdir(currentDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;

    const fullPath = path.join(currentDir, entry.name);

    if (entry.isDirectory()) {
      await walkMediaDirectory(fullPath, rootDir, songs, photos);
      continue;
    }

    if (!entry.isFile()) continue;

    const ext = path.extname(entry.name).toLowerCase();
    const classified = getMediaClassification(ext);
    if (!classified) continue;

    let stat: fs.Stats;
    try {
      stat = await fsp.stat(fullPath);
    } catch {
      continue;
    }

    const relNative = path.relative(rootDir, fullPath);
    const relPosix = relNative.split(path.sep).join("/");
    const folderPosix = path.posix.dirname(relPosix);
    const encoded = encodePathSegments(relPosix);

    const item: MediaItem = {
      id: Buffer.from(relPosix, "utf8").toString("base64url"),
      name: entry.name,
      displayName: formatDisplayTitle(entry.name, classified.kind),
      relativePath: relPosix,
      folder: folderPosix === "." ? "Root" : folderPosix,
      extension: ext.replace(".", "").toUpperCase(),
      kind: classified.kind,
      mimeType: classified.mimeType,
      sizeBytes: stat.size,
      modifiedAt: stat.mtime.toISOString(),
      streamUrl: `/api/media/stream/${encoded}`,
      downloadUrl: `/api/media/download/${encoded}`,
    };

    if (classified.kind === "audio") {
      songs.push(item);
    } else {
      photos.push(item);
    }
  }
}

export async function scanMediaLibrary(): Promise<{
  songs: MediaItem[];
  photos: MediaItem[];
  mediaFolderName: string;
}> {
  if (await isGitHubMediaConfigured()) {
    return scanGitHubMediaLibrary();
  }

  const rootDir = getMediaRoot();
  const songs: MediaItem[] = [];
  const photos: MediaItem[] = [];

  if (fs.existsSync(rootDir)) {
    await walkMediaDirectory(rootDir, rootDir, songs, photos);
  }

  songs.sort((a, b) => a.displayName.localeCompare(b.displayName));
  photos.sort((a, b) => a.name.localeCompare(b.name));

  return {
    songs,
    photos,
    mediaFolderName: path.basename(rootDir),
  };
}

export async function resolveSafeMediaPath(
  rawSegments: string[]
): Promise<ResolvedMediaFile | null> {
  const decodedSegments = decodeSafePathSegments(rawSegments);
  if (!decodedSegments) {
    return null;
  }

  if (decodedSegments[0] === "gh") {
    if (!(await isGitHubMediaConfigured())) {
      return null;
    }
    return resolveGitHubMediaFile(decodedSegments);
  }

  const rootDir = getMediaRoot();
  if (!fs.existsSync(rootDir)) {
    return null;
  }

  const realRoot = await fsp.realpath(rootDir);
  const candidate = path.resolve(realRoot, ...decodedSegments);
  const realRootWithSep = realRoot.endsWith(path.sep)
    ? realRoot
    : realRoot + path.sep;

  if (!candidate.startsWith(realRootWithSep)) {
    return null;
  }

  let realTarget: string;
  let stat: fs.Stats;
  try {
    realTarget = await fsp.realpath(candidate);
    if (!realTarget.startsWith(realRootWithSep)) {
      return null;
    }
    stat = await fsp.stat(realTarget);
  } catch {
    return null;
  }

  if (!stat.isFile()) {
    return null;
  }

  const ext = path.extname(realTarget).toLowerCase();
  const classified = getMediaClassification(ext);
  if (!classified) {
    return null;
  }

  return {
    source: "local",
    absolutePath: realTarget,
    filename: path.basename(realTarget),
    mimeType: classified.mimeType,
    kind: classified.kind,
    sizeBytes: stat.size,
  };
}

export function createWebFileStream(
  filePath: string,
  start?: number,
  end?: number
): ReadableStream<Uint8Array> {
  const nodeStream = fs.createReadStream(
    filePath,
    start !== undefined && end !== undefined ? { start, end } : undefined
  );

  let closed = false;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk) => {
        if (closed) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        controller.enqueue(new Uint8Array(buf));
      });
      nodeStream.on("end", () => {
        if (closed) return;
        closed = true;
        controller.close();
      });
      nodeStream.on("error", (err) => {
        if (closed) return;
        closed = true;
        controller.error(err);
      });
    },
    cancel() {
      closed = true;
      nodeStream.destroy();
    },
  });
}

export async function openMediaStream(
  file: ResolvedMediaFile,
  range?: { start: number; end: number }
): Promise<OpenedMediaStream> {
  if (file.source === "github") {
    return openGitHubMediaStream(file, range);
  }

  return {
    stream: createWebFileStream(file.absolutePath, range?.start, range?.end),
    start: range?.start,
    end: range?.end,
    contentLength: range ? range.end - range.start + 1 : file.sizeBytes,
  };
}
