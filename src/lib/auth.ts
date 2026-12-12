import type { NextAuthOptions, Session } from "next-auth";
import { getServerSession } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { NextResponse } from "next/server";
import { isWhitelistedEmail, normalizeEmail } from "./whitelist";

interface GoogleProfile {
  email?: string;
  email_verified?: boolean;
}

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") {
        return "/login?error=AccessDenied";
      }

      const googleProfile = profile as GoogleProfile | undefined;
      const email = normalizeEmail(googleProfile?.email ?? user?.email);
      const emailVerified = googleProfile?.email_verified !== false;

      if (!emailVerified || !isWhitelistedEmail(email)) {
        return "/login?error=AccessDenied";
      }

      return true;
    },
    async jwt({ token, user, profile }) {
      const candidateEmail = normalizeEmail(
        (profile as GoogleProfile | undefined)?.email ?? user?.email ?? token.email
      );

      if (!isWhitelistedEmail(candidateEmail)) {
        return {
          ...token,
          email: undefined,
          authorized: false,
        };
      }

      return {
        ...token,
        email: candidateEmail,
        authorized: true,
      };
    },
    async session({ session, token }) {
      const email = normalizeEmail(token.email as string | undefined);
      if (!token.authorized || !isWhitelistedEmail(email)) {
        return {
          ...session,
          user: undefined,
          expires: new Date(0).toISOString(),
        };
      }

      if (session.user) {
        session.user.email = email;
      }

      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export async function getAuthenticatedSession(): Promise<{
  session: Session;
  email: string;
} | null> {
  const session = await getServerSession(authOptions);
  const email = normalizeEmail(session?.user?.email);

  if (!session || !isWhitelistedEmail(email)) {
    return null;
  }

  return { session, email };
}

export async function requireWhitelistedSession(): Promise<
  | { ok: true; session: Session; email: string }
  | { ok: false; response: NextResponse }
> {
  const session = await getServerSession(authOptions);
  const rawEmail = session?.user?.email;

  if (!session || !rawEmail) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  const email = normalizeEmail(rawEmail);
  if (!isWhitelistedEmail(email)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: Email is not on the private access whitelist." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session, email };
}
