"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Download,
  Folder,
  ListOrdered,
  Music,
  Pause,
  Play,
  PlayCircle,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
} from "lucide-react";
import type { MediaItem, MediaListResponse } from "@/lib/types";
import { type PlaybackMode, useAudioPlayer } from "./AudioPlayerContext";
import { useThemeSettings } from "./ThemeSettingsContext";

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  return `${(bytes / 1024 ** idx).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

type SortKey = "name" | "recent" | "size";

export function SongsView() {
  const [songs, setSongs] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("name");

  const { settings } = useThemeSettings();
  const {
    currentTrack,
    isPlaying,
    autoPlay,
    playbackMode,
    playTrack,
    setQueueAndPlay,
    startAutoPlay,
    toggleAutoPlay,
    setPlaybackMode,
  } = useAudioPlayer();

  useEffect(() => {
    let active = true;
    fetch("/api/media/list")
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | (MediaListResponse & { error?: string })
          | null;
        if (!res.ok) {
          throw new Error(data?.error || "Failed to load music library.");
        }
        return data as MediaListResponse;
      })
      .then((data) => {
        if (active) setSongs(data.songs ?? []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const folders = useMemo(() => {
    const set = new Set<string>(songs.map((s) => s.folder));
    return ["ALL", ...Array.from(set).sort()];
  }, [songs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = songs.filter((song) => {
      if (folderFilter !== "ALL" && song.folder !== folderFilter) return false;
      if (!q) return true;
      return (
        song.displayName.toLowerCase().includes(q) ||
        song.name.toLowerCase().includes(q) ||
        song.folder.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortKey === "size") return b.sizeBytes - a.sizeBytes;
      if (sortKey === "recent") {
        return (
          new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime()
        );
      }
      return a.displayName.localeCompare(b.displayName);
    });
  }, [songs, query, folderFilter, sortKey]);

  const handleAutoPlayStart = () => {
    if (filtered.length > 0) {
      startAutoPlay(filtered);
    }
  };

  const handlePlayInOrder = () => {
    setPlaybackMode("order");
    if (filtered.length > 0) {
      setQueueAndPlay(filtered, 0);
    }
  };

  const handleShufflePlay = () => {
    setPlaybackMode("random");
    if (filtered.length === 0) return;
    const rand = Math.floor(Math.random() * filtered.length);
    setQueueAndPlay(filtered, rand);
  };

  const playbackModes: {
    id: PlaybackMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "order", label: "In Order", icon: ListOrdered },
    { id: "random", label: "Random", icon: Shuffle },
    { id: "loop-all", label: "Loop All", icon: Repeat },
    { id: "repeat-one", label: "Repeat One", icon: Repeat1 },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Playback Mode Controls */}
      <div className="glass-panel flex flex-col gap-4 rounded-2xl p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Music & Songs</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {loading
                ? "Scanning private audio library..."
                : `${filtered.length} of ${songs.length} tracks • Authenticated range streaming`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAutoPlayStart}
              disabled={filtered.length === 0}
              className="accent-bg inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold shadow-sm disabled:opacity-50"
            >
              <PlayCircle className="h-4 w-4" />
              Auto-Play Songs
            </button>

            <button
              type="button"
              onClick={toggleAutoPlay}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                autoPlay ? "accent-soft" : "glass-card"
              }`}
              style={
                autoPlay ? { borderColor: "var(--accent)" } : undefined
              }
              title="When ON, the next song plays automatically when the current song ends"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoPlay ? "bg-emerald-400" : "bg-zinc-500"
                }`}
              />
              Auto-Play: {autoPlay ? "ON" : "OFF"}
            </button>

            <button
              type="button"
              onClick={handlePlayInOrder}
              disabled={filtered.length === 0}
              className="glass-card inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              Play From Start
            </button>
            <button
              type="button"
              onClick={handleShufflePlay}
              disabled={filtered.length === 0}
              className="glass-card inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium disabled:opacity-50"
            >
              <Shuffle className="h-4 w-4" />
              Play Random
            </button>
          </div>
        </div>

        {/* Playback Order / Playbook Mode Selector */}
        <div
          className="flex flex-col gap-2 border-t pt-3.5 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <span
            className="text-xs font-medium"
            style={{ color: "var(--text-secondary)" }}
          >
            Playback Order Mode:
          </span>
          <div className="flex flex-wrap gap-2">
            {playbackModes.map((mode) => {
              const Icon = mode.icon;
              const active = playbackMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setPlaybackMode(mode.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active ? "accent-bg" : "glass-card"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs by title or folder..."
            className="w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          aria-label="Filter by folder"
          className="rounded-xl border px-3.5 py-2.5 text-sm outline-none"
          style={{
            backgroundColor: "var(--bg-input)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          {folders.map((f) => (
            <option key={f} value={f}>
              {f === "ALL" ? "All Folders" : f}
            </option>
          ))}
        </select>

        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          aria-label="Sort tracks"
          className="rounded-xl border px-3.5 py-2.5 text-sm outline-none"
          style={{
            backgroundColor: "var(--bg-input)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          <option value="name">Sort: Title A-Z</option>
          <option value="recent">Sort: Recently Modified</option>
          <option value="size">Sort: Largest File</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Songs Listing (Respects viewDensity setting: grid vs compact) */}
      {!loading && filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <Music
            className="mx-auto mb-3 h-10 w-10"
            style={{ color: "var(--text-muted)" }}
          />
          <p className="font-medium">No matching audio files found</p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            Adjust your search filter or add audio files to your private folder.
          </p>
        </div>
      ) : settings.viewDensity === "grid" ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((song) => {
            const isCurrent = currentTrack?.id === song.id;
            const activePlaying = isCurrent && isPlaying;
            return (
              <div
                key={song.id}
                className="glass-card flex flex-col justify-between gap-3 rounded-2xl p-4"
                style={
                  isCurrent ? { borderColor: "var(--accent)" } : undefined
                }
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => playTrack(song, filtered)}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                      isCurrent ? "accent-bg" : "accent-soft hover:scale-105"
                    }`}
                    title={activePlaying ? "Pause" : "Play"}
                  >
                    {activePlaying ? (
                      <Pause className="h-5 w-5" />
                    ) : (
                      <Play className="ml-0.5 h-5 w-5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold">
                      {song.displayName}
                    </p>
                    <p
                      className="mt-1 truncate text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {song.name}
                    </p>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between border-t pt-2.5 text-xs"
                  style={{
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-muted)",
                  }}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    <Folder className="h-3.5 w-3.5" />
                    {song.folder} • {song.extension} •{" "}
                    {formatBytes(song.sizeBytes)}
                  </span>
                  <a
                    href={song.downloadUrl}
                    download={song.name}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-medium transition hover:bg-white/10"
                    style={{ color: "var(--text-primary)" }}
                    title="Secure Download"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {filtered.map((song, idx) => {
              const isCurrent = currentTrack?.id === song.id;
              const activePlaying = isCurrent && isPlaying;
              return (
                <div
                  key={song.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-white/5"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: isCurrent ? "var(--accent-soft)" : undefined,
                  }}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className="w-7 text-right text-xs tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => playTrack(song, filtered)}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isCurrent ? "accent-bg" : "glass-card"
                      }`}
                    >
                      {activePlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="ml-0.5 h-3.5 w-3.5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {song.displayName}
                      </p>
                      <p
                        className="truncate text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {song.folder} • {song.extension}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className="hidden text-xs tabular-nums sm:inline"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {formatBytes(song.sizeBytes)}
                    </span>
                    <a
                      href={song.downloadUrl}
                      download={song.name}
                      className="glass-card inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                      title="Download"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Download</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
