import { NextRequest, NextResponse } from "next/server";
import { requireWhitelistedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  AccentColor,
  SidebarPosition,
  ThemeMode,
  UserSettingsData,
  ViewDensity,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_SETTINGS: UserSettingsData = {
  themeMode: "dark",
  accentColor: "emerald",
  viewDensity: "grid",
  dashboardTitle: "song_lp Vault",
  sidebarCollapsed: false,
  sidebarPosition: "left",
};

const VALID_THEMES = new Set<ThemeMode>(["dark", "light"]);
const VALID_ACCENTS = new Set<AccentColor>([
  "emerald",
  "violet",
  "amber",
  "rose",
]);
const VALID_DENSITIES = new Set<ViewDensity>(["grid", "compact"]);
const VALID_POSITIONS = new Set<SidebarPosition>(["left", "right"]);

function toSettingsDto(record: {
  themeMode: string;
  accentColor: string;
  viewDensity: string;
  dashboardTitle: string;
  sidebarCollapsed: boolean;
  sidebarPosition: string;
}): UserSettingsData {
  return {
    themeMode: VALID_THEMES.has(record.themeMode as ThemeMode)
      ? (record.themeMode as ThemeMode)
      : "dark",
    accentColor: VALID_ACCENTS.has(record.accentColor as AccentColor)
      ? (record.accentColor as AccentColor)
      : "emerald",
    viewDensity: VALID_DENSITIES.has(record.viewDensity as ViewDensity)
      ? (record.viewDensity as ViewDensity)
      : "grid",
    dashboardTitle: record.dashboardTitle || DEFAULT_SETTINGS.dashboardTitle,
    sidebarCollapsed: Boolean(record.sidebarCollapsed),
    sidebarPosition: VALID_POSITIONS.has(record.sidebarPosition as SidebarPosition)
      ? (record.sidebarPosition as SidebarPosition)
      : "left",
  };
}

export async function GET() {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  const existing = await prisma.userSettings.findUnique({
    where: { userEmail: auth.email },
  });

  if (!existing) {
    const created = await prisma.userSettings.create({
      data: {
        userEmail: auth.email,
        ...DEFAULT_SETTINGS,
      },
    });
    return NextResponse.json({ settings: toSettingsDto(created) });
  }

  return NextResponse.json({ settings: toSettingsDto(existing) });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireWhitelistedSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const current = await prisma.userSettings.findUnique({
    where: { userEmail: auth.email },
  });
  const base = current ? toSettingsDto(current) : DEFAULT_SETTINGS;

  const next: UserSettingsData = {
    themeMode: VALID_THEMES.has(body.themeMode as ThemeMode)
      ? (body.themeMode as ThemeMode)
      : base.themeMode,
    accentColor: VALID_ACCENTS.has(body.accentColor as AccentColor)
      ? (body.accentColor as AccentColor)
      : base.accentColor,
    viewDensity: VALID_DENSITIES.has(body.viewDensity as ViewDensity)
      ? (body.viewDensity as ViewDensity)
      : base.viewDensity,
    dashboardTitle:
      typeof body.dashboardTitle === "string"
        ? body.dashboardTitle.trim().slice(0, 60) || DEFAULT_SETTINGS.dashboardTitle
        : base.dashboardTitle,
    sidebarCollapsed:
      typeof body.sidebarCollapsed === "boolean"
        ? body.sidebarCollapsed
        : base.sidebarCollapsed,
    sidebarPosition: VALID_POSITIONS.has(body.sidebarPosition as SidebarPosition)
      ? (body.sidebarPosition as SidebarPosition)
      : base.sidebarPosition,
  };

  const saved = await prisma.userSettings.upsert({
    where: { userEmail: auth.email },
    update: next,
    create: {
      userEmail: auth.email,
      ...next,
    },
  });

  return NextResponse.json({ settings: toSettingsDto(saved) });
}
