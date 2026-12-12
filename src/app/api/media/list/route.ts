import { NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { scanMediaLibrary } from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  try {
    const { songs, photos, mediaFolderName } = await scanMediaLibrary();

    const totalAudioBytes = songs.reduce((acc, s) => acc + s.sizeBytes, 0);
    const totalPhotoBytes = photos.reduce((acc, p) => acc + p.sizeBytes, 0);

    return NextResponse.json(
      {
        songs,
        photos,
        stats: {
          totalSongs: songs.length,
          totalPhotos: photos.length,
          totalAudioBytes,
          totalPhotoBytes,
          mediaFolderName,
        },
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load media library.";
    console.error("[api/media/list]", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
