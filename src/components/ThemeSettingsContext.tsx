"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { UserSettingsData } from "@/lib/types";

const DEFAULT_SETTINGS: UserSettingsData = {
  themeMode: "dark",
  accentColor: "emerald",
  viewDensity: "grid",
  dashboardTitle: "song_lp Vault",
  sidebarCollapsed: false,
  sidebarPosition: "left",
};

interface ThemeSettingsContextValue {
  settings: UserSettingsData;
  isLoaded: boolean;
  isSaving: boolean;
  updateSettings: (patch: Partial<UserSettingsData>) => Promise<void>;
  resetSettings: () => Promise<void>;
}

const ThemeSettingsContext = createContext<ThemeSettingsContextValue | null>(
  null
);

export function ThemeSettingsProvider({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings?: UserSettingsData;
}) {
  const [settings, setSettings] = useState<UserSettingsData>(
    initialSettings ?? DEFAULT_SETTINGS
  );
  const [isLoaded, setIsLoaded] = useState(Boolean(initialSettings));
  const [isSaving, setIsSaving] = useState(false);
  const pendingPatchRef = useRef<Partial<UserSettingsData>>({});
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Apply theme attributes to <html> immediately
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", settings.themeMode);
    root.setAttribute("data-accent", settings.accentColor);
  }, [settings.themeMode, settings.accentColor]);

  // Fetch persisted settings on mount if not provided by server
  useEffect(() => {
    if (initialSettings) return;
    let active = true;
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.settings) {
          setSettings(data.settings);
        }
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [initialSettings]);

  const flushPersist = useCallback(async (patch: Partial<UserSettingsData>) => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.settings) {
          setSettings(data.settings);
        }
      }
    } finally {
      setIsSaving(false);
    }
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettingsData>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        const toSend = pendingPatchRef.current;
        pendingPatchRef.current = {};
        void flushPersist(toSend);
      }, 220);
    },
    [flushPersist]
  );

  const resetSettings = useCallback(async () => {
    setSettings(DEFAULT_SETTINGS);
    await flushPersist(DEFAULT_SETTINGS);
  }, [flushPersist]);

  return (
    <ThemeSettingsContext.Provider
      value={{ settings, isLoaded, isSaving, updateSettings, resetSettings }}
    >
      {children}
    </ThemeSettingsContext.Provider>
  );
}

export function useThemeSettings() {
  const ctx = useContext(ThemeSettingsContext);
  if (!ctx) {
    throw new Error(
      "useThemeSettings must be used inside ThemeSettingsProvider"
    );
  }
  return ctx;
}
