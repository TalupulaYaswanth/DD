"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { MediaItem } from "@/lib/types";

export type RepeatMode = "off" | "all" | "one";
export type PlaybackMode = "order" | "random" | "loop-all" | "repeat-one";

const AUTOPLAY_STORAGE_KEY = "song_lp_autoplay";
const PLAYBACK_MODE_STORAGE_KEY = "song_lp_playback_mode";

interface AudioPlayerContextValue {
  queue: MediaItem[];
  currentTrack: MediaItem | null;
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  autoPlay: boolean;
  playbackMode: PlaybackMode;
  shuffle: boolean;
  repeatMode: RepeatMode;
  setQueueAndPlay: (tracks: MediaItem[], startIndex?: number) => void;
  startAutoPlay: (tracks: MediaItem[]) => void;
  togglePlayPause: () => void;
  playTrack: (track: MediaItem, allTracks?: MediaItem[]) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  setAutoPlay: (enabled: boolean) => void;
  toggleAutoPlay: () => void;
  setPlaybackMode: (mode: PlaybackMode) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<MediaItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [autoPlay, setAutoPlayState] = useState<boolean>(true);
  const [playbackMode, setPlaybackModeState] =
    useState<PlaybackMode>("order");

  const shuffle = playbackMode === "random";
  const repeatMode: RepeatMode =
    playbackMode === "loop-all"
      ? "all"
      : playbackMode === "repeat-one"
      ? "one"
      : "off";

  // Restore saved Auto-Play & Playback Mode preferences
  useEffect(() => {
    try {
      const savedAuto = window.localStorage.getItem(AUTOPLAY_STORAGE_KEY);
      if (savedAuto === "false") setAutoPlayState(false);
      if (savedAuto === "true") setAutoPlayState(true);

      const savedMode = window.localStorage.getItem(
        PLAYBACK_MODE_STORAGE_KEY
      ) as PlaybackMode | null;
      if (
        savedMode &&
        ["order", "random", "loop-all", "repeat-one"].includes(savedMode)
      ) {
        setPlaybackModeState(savedMode);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const setAutoPlay = useCallback((enabled: boolean) => {
    setAutoPlayState(enabled);
    try {
      window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleAutoPlay = useCallback(() => {
    setAutoPlayState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const setPlaybackMode = useCallback((mode: PlaybackMode) => {
    setPlaybackModeState(mode);
    try {
      window.localStorage.setItem(PLAYBACK_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length
      ? queue[currentIndex]
      : null;

  // Create persistent audio element on client
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.volume = 0.85;
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () =>
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onDurationChange);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onDurationChange);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, []);

  const loadAndPlayIndex = useCallback(
    (list: MediaItem[], idx: number) => {
      const audio = audioRef.current;
      const track = list[idx];
      if (!audio || !track) return;

      setCurrentIndex(idx);
      setCurrentTime(0);
      setDuration(0);

      if (audio.src !== window.location.origin + track.streamUrl) {
        audio.src = track.streamUrl;
      }
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    },
    []
  );

  const nextTrack = useCallback(() => {
    if (queue.length === 0) return;

    if (playbackMode === "random" && queue.length > 1) {
      let randomIdx = Math.floor(Math.random() * queue.length);
      if (randomIdx === currentIndex) {
        randomIdx = (currentIndex + 1) % queue.length;
      }
      loadAndPlayIndex(queue, randomIdx);
      return;
    }

    const nextIdx = currentIndex + 1;
    if (nextIdx < queue.length) {
      loadAndPlayIndex(queue, nextIdx);
    } else if (playbackMode === "loop-all") {
      loadAndPlayIndex(queue, 0);
    } else {
      setIsPlaying(false);
    }
  }, [queue, playbackMode, currentIndex, loadAndPlayIndex]);

  const prevTrack = useCallback(() => {
    if (queue.length === 0) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const prevIdx =
      currentIndex > 0 ? currentIndex - 1 : queue.length - 1;
    loadAndPlayIndex(queue, prevIdx);
  }, [queue, currentIndex, loadAndPlayIndex]);

  // Handle track ending according to autoPlay & playbackMode
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (!autoPlay) {
        setIsPlaying(false);
        return;
      }
      if (playbackMode === "repeat-one") {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      nextTrack();
    };

    audio.addEventListener("ended", handleEnded);
    return () => audio.removeEventListener("ended", handleEnded);
  }, [autoPlay, playbackMode, nextTrack]);

  const setQueueAndPlay = useCallback(
    (tracks: MediaItem[], startIndex = 0) => {
      if (tracks.length === 0) return;
      setQueue(tracks);
      loadAndPlayIndex(tracks, startIndex);
    },
    [loadAndPlayIndex]
  );

  const startAutoPlay = useCallback(
    (tracks: MediaItem[]) => {
      if (tracks.length === 0) return;
      setAutoPlay(true);
      const startIndex =
        playbackMode === "random"
          ? Math.floor(Math.random() * tracks.length)
          : 0;
      setQueue(tracks);
      loadAndPlayIndex(tracks, startIndex);
    },
    [playbackMode, setAutoPlay, loadAndPlayIndex]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const playTrack = useCallback(
    (track: MediaItem, allTracks?: MediaItem[]) => {
      if (currentTrack?.id === track.id) {
        togglePlayPause();
        return;
      }
      const sourceList = allTracks && allTracks.length > 0 ? allTracks : queue;
      const idx = sourceList.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        setQueue(sourceList);
        loadAndPlayIndex(sourceList, idx);
      } else {
        const nextList = [track, ...sourceList];
        setQueue(nextList);
        loadAndPlayIndex(nextList, 0);
      }
    },
    [currentTrack, queue, togglePlayPause, loadAndPlayIndex]
  );

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  // Sync lock-screen / notification media controls on mobile & desktop PWAs
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }

    const mediaSession = navigator.mediaSession;
    if (!currentTrack) {
      mediaSession.metadata = null;
      mediaSession.playbackState = "none";
      return;
    }

    if (typeof MediaMetadata !== "undefined") {
      mediaSession.metadata = new MediaMetadata({
        title: currentTrack.displayName,
        artist: currentTrack.folder || "song_lp Vault",
        album: "song_lp Vault",
        artwork: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      });
    }

    mediaSession.playbackState = isPlaying ? "playing" : "paused";

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported actions
      }
    };

    safeSetHandler("play", () => {
      audioRef.current?.play().catch(() => {});
    });
    safeSetHandler("pause", () => {
      audioRef.current?.pause();
    });
    safeSetHandler("previoustrack", () => prevTrack());
    safeSetHandler("nexttrack", () => nextTrack());
    safeSetHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        seekTo(details.seekTime);
      }
    });

    return () => {
      safeSetHandler("play", null);
      safeSetHandler("pause", null);
      safeSetHandler("previoustrack", null);
      safeSetHandler("nexttrack", null);
      safeSetHandler("seekto", null);
    };
  }, [currentTrack, isPlaying, nextTrack, prevTrack, seekTo]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audio.muted = nextMuted;
  }, [isMuted]);

  const toggleShuffle = useCallback(() => {
    setPlaybackMode(playbackMode === "random" ? "order" : "random");
  }, [playbackMode, setPlaybackMode]);

  const cycleRepeat = useCallback(() => {
    const next: PlaybackMode =
      playbackMode === "order" || playbackMode === "random"
        ? "loop-all"
        : playbackMode === "loop-all"
        ? "repeat-one"
        : "order";
    setPlaybackMode(next);
  }, [playbackMode, setPlaybackMode]);

  return (
    <AudioPlayerContext.Provider
      value={{
        queue,
        currentTrack,
        currentIndex,
        isPlaying,
        currentTime,
        duration,
        volume,
        isMuted,
        autoPlay,
        playbackMode,
        shuffle,
        repeatMode,
        setQueueAndPlay,
        startAutoPlay,
        togglePlayPause,
        playTrack,
        nextTrack,
        prevTrack,
        seekTo,
        setVolume,
        toggleMute,
        setAutoPlay,
        toggleAutoPlay,
        setPlaybackMode,
        toggleShuffle,
        cycleRepeat,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error("useAudioPlayer must be used inside AudioPlayerProvider");
  }
  return ctx;
}
