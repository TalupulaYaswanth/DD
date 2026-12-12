"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import { AudioPlayerProvider } from "./AudioPlayerContext";
import { ThemeSettingsProvider } from "./ThemeSettingsContext";
import type { UserSettingsData } from "@/lib/types";

export function Providers({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings?: UserSettingsData;
}) {
  return (
    <SessionProvider>
      <ThemeSettingsProvider initialSettings={initialSettings}>
        <AudioPlayerProvider>{children}</AudioPlayerProvider>
      </ThemeSettingsProvider>
    </SessionProvider>
  );
}
