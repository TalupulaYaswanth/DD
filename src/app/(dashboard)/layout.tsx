import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Providers } from "@/components/Providers";
import { DashboardShell } from "@/components/DashboardShell";
import type {
  AccentColor,
  SidebarPosition,
  ThemeMode,
  UserSettingsData,
  ViewDensity,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthenticatedSession();
  if (!auth) {
    redirect("/login");
  }

  let record = await prisma.userSettings.findUnique({
    where: { userEmail: auth.email },
  });

  if (!record) {
    record = await prisma.userSettings.create({
      data: {
        userEmail: auth.email,
      },
    });
  }

  const initialSettings: UserSettingsData = {
    themeMode: record.themeMode === "light" ? "light" : ("dark" as ThemeMode),
    accentColor: (["emerald", "violet", "amber", "rose"].includes(
      record.accentColor
    )
      ? record.accentColor
      : "emerald") as AccentColor,
    viewDensity: record.viewDensity === "compact"
      ? "compact"
      : ("grid" as ViewDensity),
    dashboardTitle: record.dashboardTitle || "song_lp Vault",
    sidebarCollapsed: Boolean(record.sidebarCollapsed),
    sidebarPosition: record.sidebarPosition === "right"
      ? "right"
      : ("left" as SidebarPosition),
  };

  return (
    <Providers initialSettings={initialSettings}>
      <DashboardShell
        userEmail={auth.email}
        userName={auth.session.user?.name}
      >
        {children}
      </DashboardShell>
    </Providers>
  );
}
