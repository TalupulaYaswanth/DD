"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FolderLock,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Music,
  NotebookPen,
  Play,
  ShieldCheck,
} from "lucide-react";
import type { MediaListResponse, NoteItem, VaultLinkItem } from "@/lib/types";
import { useAudioPlayer } from "./AudioPlayerContext";

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  return `${(bytes / 1024 ** idx).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function OverviewView({ userEmail }: { userEmail: string }) {
  const [media, setMedia] = useState<MediaListResponse | null>(null);
  const [linksCount, setLinksCount] = useState<number>(0);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { playTrack } = useAudioPlayer();

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/media/list").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/vault").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/notes").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([mediaData, vaultData, notesData]) => {
        if (!active) return;
        if (mediaData) setMedia(mediaData);
        if (Array.isArray(vaultData?.links)) {
          setLinksCount((vaultData.links as VaultLinkItem[]).length);
        }
        if (Array.isArray(notesData?.notes)) {
          setNotes(notesData.notes as NoteItem[]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalBytes =
    (media?.stats.totalAudioBytes ?? 0) + (media?.stats.totalPhotoBytes ?? 0);

  return (
    <div className="space-y-6">
      {/* Security Status Banner */}
      <section className="glass-panel rounded-2xl p-5 md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold accent-soft">
              <ShieldCheck className="h-3.5 w-3.5" />
              Strict 2-Email Whitelist Enforced
            </div>
            <h2 className="text-xl font-bold tracking-tight md:text-2xl">
              Welcome back to your private storage vault
            </h2>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Signed in as <span className="font-medium">{userEmail}</span>.
              Media in{" "}
              <code className="rounded bg-black/25 px-1.5 py-0.5 text-xs">
                {media?.stats.mediaFolderName ?? "songs_lp"}
              </code>{" "}
              is served exclusively through authenticated API streams.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border px-4 py-3 text-xs" style={{ borderColor: "var(--border-subtle)" }}>
            <Lock className="h-4 w-4 accent-text shrink-0" />
            <div>
              <p className="font-semibold">Zero Public Exposure</p>
              <p style={{ color: "var(--text-muted)" }}>
                Outside /public • Range-secured
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Metric Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/songs" className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
              Music & Songs
            </span>
            <span className="accent-soft rounded-xl p-2">
              <Music className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold">
            {loading ? "..." : media?.stats.totalSongs ?? 0}
          </p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            {formatBytes(media?.stats.totalAudioBytes ?? 0)} total audio
          </p>
        </Link>

        <Link href="/photos" className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
              Photo Gallery
            </span>
            <span className="accent-soft rounded-xl p-2">
              <ImageIcon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold">
            {loading ? "..." : media?.stats.totalPhotos ?? 0}
          </p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            {formatBytes(media?.stats.totalPhotoBytes ?? 0)} total photos
          </p>
        </Link>

        <Link href="/vault" className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
              External Link Vault
            </span>
            <span className="accent-soft rounded-xl p-2">
              <FolderLock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold">
            {loading ? "..." : linksCount}
          </p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            Saved cloud links & resources
          </p>
        </Link>

        <Link href="/notes" className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
              Personal Notes
            </span>
            <span className="accent-soft rounded-xl p-2">
              <NotebookPen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold">
            {loading ? "..." : notes.length}
          </p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            <HardDrive className="mr-1 inline h-3 w-3" />
            {formatBytes(totalBytes)} local media
          </p>
        </Link>
      </section>

      {/* Quick Previews */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quick Play Tracks */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">Quick Play Songs</h3>
            <Link
              href="/songs"
              className="accent-text inline-flex items-center gap-1 text-xs font-medium hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {(media?.songs ?? []).slice(0, 5).map((song) => (
              <div
                key={song.id}
                className="glass-card flex items-center justify-between rounded-xl px-3.5 py-2.5"
              >
                <div className="min-w-0 pr-3">
                  <p className="truncate text-sm font-medium">
                    {song.displayName}
                  </p>
                  <p
                    className="truncate text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {song.extension} • {formatBytes(song.sizeBytes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => playTrack(song, media?.songs ?? [])}
                  className="accent-soft flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition hover:scale-105"
                  title="Play track"
                >
                  <Play className="h-4 w-4" />
                </button>
              </div>
            ))}
            {!loading && (media?.songs.length ?? 0) === 0 && (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                No audio files found in the private media folder.
              </p>
            )}
          </div>
        </div>

        {/* Recent Photos + Notes */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">Recent Photos</h3>
            <Link
              href="/photos"
              className="accent-text inline-flex items-center gap-1 text-xs font-medium hover:underline"
            >
              Open gallery <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {(media?.photos ?? []).slice(0, 6).map((photo) => (
              <Link
                key={photo.id}
                href="/photos"
                className="group relative aspect-square overflow-hidden rounded-xl border"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.streamUrl}
                  alt={photo.displayName}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </Link>
            ))}
            {!loading && (media?.photos.length ?? 0) === 0 && (
              <p className="col-span-3 text-sm" style={{ color: "var(--text-muted)" }}>
                No photos found in the private media folder.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
