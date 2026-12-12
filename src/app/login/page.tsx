"use client";

import React, { Suspense } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Lock, ShieldCheck } from "lucide-react";

function LoginCard() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const isDenied = error === "AccessDenied";

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      {/* Ambient radial glow */}
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-45"
        style={{
          background:
            "radial-gradient(circle at 25% 20%, rgba(16, 185, 129, 0.22), transparent 45%), radial-gradient(circle at 80% 75%, rgba(139, 92, 246, 0.18), transparent 45%)",
        }}
      />

      <div className="glass-panel w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="accent-bg mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">song_lp Vault</h1>
          <p className="mt-1.5 text-sm" style={{ color: "var(--text-secondary)" }}>
            Private Personal Media, Link Vault &amp; Notes
          </p>
        </div>

        {isDenied && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/12 p-4 text-sm text-rose-300">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold">Access Denied</p>
              <p className="mt-0.5 text-xs text-rose-200/90">
                Your Google account is not on the strict 2-email private
                whitelist. Sign in with an authorized account to continue.
              </p>
            </div>
          </div>
        )}

        {error && !isDenied && (
          <div className="mb-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            Authentication failed ({error}). Please verify your Google OAuth
            configuration in <code>.env</code>.
          </div>
        )}

        <button
          type="button"
          onClick={() => signIn("google", { callbackUrl: "/" })}
          className="accent-bg flex w-full items-center justify-center gap-3 rounded-2xl px-5 py-3.5 text-sm font-semibold shadow-md transition active:scale-[0.99]"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          Continue with Google
        </button>

        <div
          className="mt-6 rounded-2xl border p-4 text-xs"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-input)",
            color: "var(--text-muted)",
          }}
        >
          <div className="mb-1.5 flex items-center gap-1.5 font-semibold" style={{ color: "var(--text-secondary)" }}>
            <Lock className="h-3.5 w-3.5 accent-text" />
            Zero Public Exposure Policy
          </div>
          <p>
            Access is strictly restricted at OAuth sign-in, edge middleware, and
            every media streaming endpoint to the two authorized Gmail accounts.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginCard />
    </Suspense>
  );
}
