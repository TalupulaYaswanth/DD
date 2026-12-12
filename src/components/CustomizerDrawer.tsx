"use client";

import React from "react";
import {
  Check,
  LayoutGrid,
  List,
  Moon,
  PanelLeft,
  PanelRight,
  RotateCcw,
  Sun,
  X,
} from "lucide-react";
import { useThemeSettings } from "./ThemeSettingsContext";
import type { AccentColor } from "@/lib/types";

const ACCENT_OPTIONS: { id: AccentColor; label: string; swatch: string }[] = [
  { id: "emerald", label: "Emerald", swatch: "#10b981" },
  { id: "violet", label: "Violet", swatch: "#8b5cf6" },
  { id: "amber", label: "Amber", swatch: "#f59e0b" },
  { id: "rose", label: "Rose", swatch: "#f43f5e" },
];

export function CustomizerControls() {
  const { settings, isSaving, updateSettings, resetSettings } =
    useThemeSettings();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span
          className="text-xs font-medium uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          Appearance & Layout
        </span>
        <span className="text-xs" style={{ color: "var(--text-muted)" }}>
          {isSaving ? "Saving..." : "Synced"}
        </span>
      </div>

      {/* Theme Mode */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Theme Mode</label>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => updateSettings({ themeMode: "dark" })}
            className={`glass-card flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
              settings.themeMode === "dark" ? "accent-border ring-1" : ""
            }`}
            style={
              settings.themeMode === "dark"
                ? { borderColor: "var(--accent)" }
                : undefined
            }
          >
            <Moon className="h-4 w-4" />
            Dark
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ themeMode: "light" })}
            className={`glass-card flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
              settings.themeMode === "light" ? "accent-border ring-1" : ""
            }`}
            style={
              settings.themeMode === "light"
                ? { borderColor: "var(--accent)" }
                : undefined
            }
          >
            <Sun className="h-4 w-4" />
            Light
          </button>
        </div>
      </div>

      {/* Accent Colors */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Accent Color</label>
        <div className="grid grid-cols-2 gap-2.5">
          {ACCENT_OPTIONS.map((opt) => {
            const active = settings.accentColor === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ accentColor: opt.id })}
                className="glass-card flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium"
                style={
                  active ? { borderColor: opt.swatch } : undefined
                }
              >
                <span className="flex items-center gap-2">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  {opt.label}
                </span>
                {active && <Check className="h-4 w-4 accent-text" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* View Density */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Gallery & List Density</label>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => updateSettings({ viewDensity: "grid" })}
            className="glass-card flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium"
            style={
              settings.viewDensity === "grid"
                ? { borderColor: "var(--accent)" }
                : undefined
            }
          >
            <LayoutGrid className="h-4 w-4" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ viewDensity: "compact" })}
            className="glass-card flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium"
            style={
              settings.viewDensity === "compact"
                ? { borderColor: "var(--accent)" }
                : undefined
            }
          >
            <List className="h-4 w-4" />
            Compact
          </button>
        </div>
      </div>

      {/* Dashboard Title */}
      <div className="space-y-2">
        <label htmlFor="custom-dashboard-title" className="text-sm font-medium">
          Dashboard Header Title
        </label>
        <input
          id="custom-dashboard-title"
          type="text"
          maxLength={60}
          value={settings.dashboardTitle}
          onChange={(e) => updateSettings({ dashboardTitle: e.target.value })}
          placeholder="song_lp Vault"
          className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2"
          style={{
            backgroundColor: "var(--bg-input)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        />
      </div>

      {/* Sidebar Layout Preferences */}
      <div className="space-y-3">
        <label className="text-sm font-medium">Sidebar Layout</label>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => updateSettings({ sidebarPosition: "left" })}
            className="glass-card flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium"
            style={
              settings.sidebarPosition === "left"
                ? { borderColor: "var(--accent)" }
                : undefined
            }
          >
            <PanelLeft className="h-4 w-4" />
            Left
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ sidebarPosition: "right" })}
            className="glass-card flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium"
            style={
              settings.sidebarPosition === "right"
                ? { borderColor: "var(--accent)" }
                : undefined
            }
          >
            <PanelRight className="h-4 w-4" />
            Right
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })
          }
          className="glass-card flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium"
        >
          <span>Default Collapsed Sidebar</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              settings.sidebarCollapsed ? "accent-bg" : "opacity-60"
            }`}
          >
            {settings.sidebarCollapsed ? "ON" : "OFF"}
          </span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => resetSettings()}
        className="glass-card flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium"
      >
        <RotateCcw className="h-4 w-4" />
        Reset to Defaults
      </button>
    </div>
  );
}

export function CustomizerDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div
        className="glass-panel flex h-full w-full max-w-sm flex-col overflow-y-auto p-6"
        role="dialog"
        aria-label="Customize Dashboard"
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Live Customizer</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Preferences are saved per user
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="glass-card rounded-lg p-2"
            aria-label="Close customizer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <CustomizerControls />
      </div>
    </div>
  );
}
