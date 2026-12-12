"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ChevronLeft,
  ChevronRight,
  FolderLock,
  GitBranch,
  Home,
  Image as ImageIcon,
  LogOut,
  Menu,
  Music,
  NotebookPen,
  Palette,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useThemeSettings } from "./ThemeSettingsContext";
import { useAudioPlayer } from "./AudioPlayerContext";
import { AudioPlayerBar } from "./AudioPlayerBar";
import { CustomizerDrawer } from "./CustomizerDrawer";
import { InstallAppButton } from "./InstallAppButton";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: Home },
  { href: "/songs", label: "Music & Songs", icon: Music },
  { href: "/photos", label: "Photo Gallery", icon: ImageIcon },
  { href: "/sources", label: "GitHub Sources", icon: GitBranch },
  { href: "/vault", label: "Link Vault", icon: FolderLock },
  { href: "/notes", label: "Personal Notes", icon: NotebookPen },
  { href: "/settings", label: "Customize", icon: Settings },
];

export function DashboardShell({
  userEmail,
  userName,
  children,
}: {
  userEmail: string;
  userName?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { settings, updateSettings } = useThemeSettings();
  const { currentTrack } = useAudioPlayer();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const collapsed = settings.sidebarCollapsed;
  const isRight = settings.sidebarPosition === "right";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="accent-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight">
                  {settings.dashboardTitle || "song_lp Vault"}
                </p>
                <p
                  className="truncate text-[11px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Private Media Cloud
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
            title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            className="glass-card hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg md:flex"
          >
            {collapsed ? (
              isRight ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )
            ) : isRight ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "accent-soft"
                    : "opacity-80 hover:bg-white/5 hover:opacity-100"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Account Footer */}
      <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
        {!collapsed && (
          <div className="rounded-xl px-2.5 py-2" style={{ backgroundColor: "var(--bg-input)" }}>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
              <p className="truncate text-xs font-semibold">
                {userName || "Authorized User"}
              </p>
            </div>
            <p
              className="mt-0.5 truncate text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              {userEmail}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          title="Sign Out"
          className={`glass-card flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-400 transition hover:text-rose-300 ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen">
      {/* Subtle Ambient Background */}
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-40"
        style={{
          background:
            "radial-gradient(circle at 15% 15%, var(--accent-soft), transparent 42%), radial-gradient(circle at 85% 80%, var(--accent-soft), transparent 45%)",
        }}
      />

      <div
        className={`flex min-h-screen ${
          isRight ? "md:flex-row-reverse" : "md:flex-row"
        }`}
      >
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`glass-panel sticky top-0 hidden h-screen shrink-0 transition-all duration-200 md:block ${
            collapsed ? "w-[74px]" : "w-64"
          }`}
        >
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="glass-panel relative z-10 h-full w-72">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="glass-card absolute right-3 top-3 rounded-lg p-1.5"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header
            className="glass-panel sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3 md:px-6"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="glass-card rounded-lg p-2 md:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-base font-semibold tracking-tight md:text-lg">
                  {settings.dashboardTitle || "song_lp Vault"}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <InstallAppButton />
              <span
                className="hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5 accent-text" />
                {userEmail}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="glass-card flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium md:text-sm"
              >
                <Palette className="h-4 w-4 accent-text" />
                <span className="hidden sm:inline">Customize</span>
              </button>
            </div>
          </header>

          {/* Page Content */}
          <main
            className={`mx-auto w-full max-w-7xl flex-1 p-4 md:p-6 ${
              currentTrack ? "pb-32 md:pb-28" : "pb-10"
            }`}
          >
            {children}
          </main>
        </div>
      </div>

      <AudioPlayerBar />
      <CustomizerDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
