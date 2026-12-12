"use client";

import React from "react";
import {
  Download,
  ListOrdered,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { type PlaybackMode, useAudioPlayer } from "./AudioPlayerContext";

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const MODE_LABELS: Record<PlaybackMode, string> = {
  order: "In Order",
  random: "Random",
  "loop-all": "Loop All",
  "repeat-one": "Repeat 1",
};

export function AudioPlayerBar() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    autoPlay,
    playbackMode,
    shuffle,
    repeatMode,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleAutoPlay,
    setPlaybackMode,
    toggleShuffle,
    cycleRepeat,
  } = useAudioPlayer();

  if (!currentTrack) return null;

  return (
    <div
      className="glass-panel fixed bottom-0 left-0 right-0 z-40 border-t px-4 py-3"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Track info */}
        <div className="flex min-w-0 items-center gap-3 md:w-1/4">
          <div className="accent-soft flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
            <Music className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {currentTrack.displayName}
            </p>
            <p
              className="truncate text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              {currentTrack.folder} • {MODE_LABELS[playbackMode]}
            </p>
          </div>
        </div>

        {/* Playback Controls + Seek */}
        <div className="flex flex-1 flex-col items-center gap-1.5 md:max-w-xl">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleAutoPlay}
              title={
                autoPlay
                  ? "Auto-Play is ON (plays next song automatically)"
                  : "Auto-Play is OFF (stops after current song)"
              }
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                autoPlay ? "accent-soft" : "glass-card opacity-70 hover:opacity-100"
              }`}
            >
              Auto {autoPlay ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => setPlaybackMode("order")}
              title="Play In Order"
              className={`rounded-lg p-1.5 transition ${
                playbackMode === "order"
                  ? "accent-soft"
                  : "opacity-65 hover:opacity-100"
              }`}
            >
              <ListOrdered className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleShuffle}
              title="Random / Shuffle"
              className={`rounded-lg p-1.5 transition ${
                shuffle ? "accent-soft" : "opacity-65 hover:opacity-100"
              }`}
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={prevTrack}
              title="Previous Track"
              className="rounded-lg p-1.5 opacity-80 transition hover:opacity-100"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              title={isPlaying ? "Pause" : "Play"}
              className="accent-bg flex h-9 w-9 items-center justify-center rounded-full shadow-md transition active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="ml-0.5 h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={nextTrack}
              title="Next Track"
              className="rounded-lg p-1.5 opacity-80 transition hover:opacity-100"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              title={`Repeat: ${repeatMode}`}
              className={`rounded-lg p-1.5 transition ${
                repeatMode !== "off"
                  ? "accent-soft"
                  : "opacity-65 hover:opacity-100"
              }`}
            >
              {repeatMode === "one" ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex w-full items-center gap-2.5 text-xs">
            <span
              className="w-10 text-right tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              aria-label="Seek track"
              min={0}
              max={duration || 100}
              step={0.5}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="vault-slider flex-1"
            />
            <span
              className="w-10 tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Volume & Download */}
        <div className="flex items-center justify-end gap-3 md:w-1/4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              title={isMuted ? "Unmute" : "Mute"}
              className="rounded-lg p-1.5 opacity-80 hover:opacity-100"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="vault-slider w-24"
            />
          </div>
          <a
            href={currentTrack.downloadUrl}
            download={currentTrack.name}
            title="Download Track"
            className="glass-card flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Download</span>
          </a>
        </div>
      </div>
    </div>
  );
}
