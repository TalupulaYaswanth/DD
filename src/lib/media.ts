import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { MediaItem, MediaKind } from "./types";

const AUDIO_MIME_MAP: Record<string, string> = {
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

const IMAGE_MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
};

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

function formatDisplayTitle(filename: string, kind: MediaKind): string {
  const ext = path.extname(filename);
  let base = filename.slice(0, filename.length - ext.length);
  if (kind === "audio") {
    base = base.replace(/^\[iSongs\.info\]\s*/i, "").trim();
  }
  return base || filename;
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

export interface ResolvedMediaFile {
  absolutePath: string;
  filename: string;
  mimeType: string;
  kind: MediaKind;
  sizeBytes: number;
}

export async function resolveSafeMediaPath(
  rawSegments: string[]
): Promise<ResolvedMediaFile | null> {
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
