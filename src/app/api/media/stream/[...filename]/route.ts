import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import {
  openMediaStream,
  parseByteRange,
  resolveSafeMediaPath,
} from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ filename: string[] }>;
};

export async function HEAD(_req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { filename } = await context.params;
  const file = await resolveSafeMediaPath(filename);
  if (!file) {
    return NextResponse.json({ error: "Media file not found." }, { status: 404 });
  }

  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.sizeBytes),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(req: NextRequest, context: RouteContext) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const { filename } = await context.params;
  const file = await resolveSafeMediaPath(filename);
  if (!file) {
    return NextResponse.json({ error: "Media file not found." }, { status: 404 });
  }

  const rangeHeader = req.headers.get("range");
  const parsedRange = parseByteRange(rangeHeader, file.sizeBytes);

  if (parsedRange === "invalid") {
    return new NextResponse(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${file.sizeBytes}`,
      },
    });
  }

  if (parsedRange) {
    const { start, end } = parsedRange;
    const chunkSize = end - start + 1;
    let stream: ReadableStream<Uint8Array>;
    try {
      stream = await openMediaStream(file, { start, end });
    } catch {
      return NextResponse.json(
        { error: "Unable to stream media file." },
        { status: 502 }
      );
    }

    return new NextResponse(stream, {
      status: 206,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Range": `bytes ${start}-${end}/${file.sizeBytes}`,
        "Content-Length": String(chunkSize),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  let stream: ReadableStream<Uint8Array>;
  try {
    stream = await openMediaStream(file);
  } catch {
    return NextResponse.json(
      { error: "Unable to stream media file." },
      { status: 502 }
    );
  }

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.sizeBytes),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
