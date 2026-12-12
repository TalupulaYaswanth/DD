import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { openMediaStream, resolveSafeMediaPath } from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ filename: string[] }>;
};

function buildContentDisposition(filename: string): string {
  const asciiFallback = filename.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "'");
  const utf8Encoded = encodeURIComponent(filename).replace(
    /['()*!]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${utf8Encoded}`;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { filename } = await context.params;
  const file = await resolveSafeMediaPath(filename);
  if (!file) {
    return NextResponse.json({ error: "Media file not found." }, { status: 404 });
  }

  try {
    const opened = await openMediaStream(file);
    return new NextResponse(opened.stream, {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(opened.contentLength),
        "Content-Disposition": buildContentDisposition(file.filename),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to download media file." },
      { status: 502 }
    );
  }
}
