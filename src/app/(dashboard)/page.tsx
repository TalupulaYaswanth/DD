import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/lib/auth";
import { OverviewView } from "@/components/OverviewView";

export const dynamic = "force-dynamic";

export default async function DashboardHomePage() {
  const auth = await getAuthenticatedSession();
  if (!auth) redirect("/login");

  return <OverviewView userEmail={auth.email} />;
}
