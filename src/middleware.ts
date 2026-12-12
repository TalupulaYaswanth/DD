import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isWhitelistedEmail, normalizeEmail } from "@/lib/whitelist";

const PUBLIC_PATHS = ["/login"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow NextAuth endpoints, health check, PWA static assets, and framework internals
  if (
    pathname.startsWith("/api/auth") ||
    pathname === "/api/health" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const email = normalizeEmail(token?.email as string | undefined);
  const isAuthorized = Boolean(token && token.authorized !== false && isWhitelistedEmail(email));

  // If authenticated user visits /login, redirect straight to dashboard
  if (PUBLIC_PATHS.includes(pathname)) {
    if (isAuthorized) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  // Strictly block all API routes unless whitelisted
  if (pathname.startsWith("/api/")) {
    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized: Sign in required." },
        { status: 401 }
      );
    }
    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Forbidden: Email is not whitelisted." },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // Strictly protect all dashboard pages
  if (!isAuthorized) {
    const loginUrl = new URL("/login", req.url);
    if (token && !isWhitelistedEmail(email)) {
      loginUrl.searchParams.set("error", "AccessDenied");
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
