"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { MediaItem, MediaListResponse } from "@/lib/types";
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

export function PhotosView() {
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState("ALL");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);

  const { settings } = useThemeSettings();

  useEffect(() => {
    let active = true;
    fetch("/api/media/list")
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | (MediaListResponse & { error?: string })
          | null;
        if (!res.ok) {
          throw new Error(data?.error || "Failed to load photo gallery.");
        }
        return data as MediaListResponse;
      })
      .then((data) => {
        if (active) setPhotos(data.photos ?? []);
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
    const set = new Set<string>(photos.map((p) => p.folder));
    return ["ALL", ...Array.from(set).sort()];
  }, [photos]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return photos.filter((photo) => {
      if (folderFilter !== "ALL" && photo.folder !== folderFilter) return false;
      if (!q) return true;
      return (
        photo.name.toLowerCase().includes(q) ||
        photo.folder.toLowerCase().includes(q)
      );
    });
  }, [photos, query, folderFilter]);

  const activePhoto =
    activeIndex !== null && activeIndex >= 0 && activeIndex < filtered.length
      ? filtered[activeIndex]
      : null;

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
    setZoom(1);
  }, []);

  const goNext = useCallback(() => {
    if (filtered.length === 0) return;
    setZoom(1);
    setActiveIndex((prev) =>
      prev === null ? 0 : (prev + 1) % filtered.length
    );
  }, [filtered.length]);

  const goPrev = useCallback(() => {
    if (filtered.length === 0) return;
    setZoom(1);
    setActiveIndex((prev) =>
      prev === null ? 0 : (prev - 1 + filtered.length) % filtered.length
    );
  }, [filtered.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(3, z + 0.25));
      if (e.key === "-") setZoom((z) => Math.max(0.5, z - 0.25));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, closeLightbox, goNext, goPrev]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="glass-panel flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Photo Gallery</h2>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            {loading
              ? "Scanning private image library..."
              : `${filtered.length} of ${photos.length} images • Click any photo to zoom & navigate`}
          </p>
        </div>
      </div>

      {/* Search & Folder Filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter photos by filename or folder..."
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
          aria-label="Filter photos by folder"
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
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Gallery Grid / Compact Masonry */}
      {!loading && filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <ImageIcon
            className="mx-auto mb-3 h-10 w-10"
            style={{ color: "var(--text-muted)" }}
          />
          <p className="font-medium">No images found</p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            Add images to your private folder or adjust your search filter.
          </p>
        </div>
      ) : settings.viewDensity === "grid" ? (
        <div className="columns-1 gap-4 space-y-4 sm:columns-2 md:columns-3 xl:columns-4">
          {filtered.map((photo, idx) => (
            <div
              key={photo.id}
              className="glass-card group relative break-inside-avoid overflow-hidden rounded-2xl"
            >
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setActiveIndex(idx);
                }}
                className="block w-full text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.streamUrl}
                  alt={photo.displayName}
                  loading="lazy"
                  className="h-auto w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                />
              </button>

              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{photo.name}</p>
                  <p
                    className="truncate text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {photo.extension} • {formatBytes(photo.sizeBytes)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setActiveIndex(idx);
                    }}
                    title="Preview"
                    className="rounded-lg p-1.5 opacity-75 transition hover:bg-white/10 hover:opacity-100"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={photo.downloadUrl}
                    download={photo.name}
                    title="Secure Download"
                    className="rounded-lg p-1.5 opacity-75 transition hover:bg-white/10 hover:opacity-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {filtered.map((photo, idx) => (
            <div
              key={photo.id}
              className="glass-card group relative aspect-square overflow-hidden rounded-xl"
            >
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setActiveIndex(idx);
                }}
                className="h-full w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.streamUrl}
                  alt={photo.displayName}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </button>
              <a
                href={photo.downloadUrl}
                download={photo.name}
                title="Download"
                className="absolute bottom-2 right-2 rounded-lg bg-black/65 p-1.5 text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {activePhoto && activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.name}
        >
          {/* Lightbox Top Bar */}
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {activePhoto.name}
              </p>
              <p className="text-xs text-white/60">
                {activeIndex + 1} / {filtered.length} • {activePhoto.folder} •{" "}
                {formatBytes(activePhoto.sizeBytes)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
                title="Zoom Out (-)"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="w-12 text-center text-xs tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
                title="Zoom In (+)"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
                title="Reset Zoom"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <a
                href={activePhoto.downloadUrl}
                download={activePhoto.name}
                className="accent-bg inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
              >
                <Download className="h-4 w-4" />
                Download
              </a>
              <button
                type="button"
                onClick={closeLightbox}
                className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
                title="Close (Esc)"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Lightbox Image Viewport */}
          <div className="relative flex flex-1 items-center justify-center overflow-auto p-6">
            <button
              type="button"
              onClick={goPrev}
              className="fixed left-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/60 p-3 text-white transition hover:bg-black/90"
              title="Previous Photo (Left Arrow)"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePhoto.streamUrl}
              alt={activePhoto.name}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-[82vh] max-w-[88vw] rounded-lg object-contain shadow-2xl transition-transform duration-150"
            />

            <button
              type="button"
              onClick={goNext}
              className="fixed right-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/60 p-3 text-white transition hover:bg-black/90"
              title="Next Photo (Right Arrow)"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
