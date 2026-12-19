import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppSidebar } from "@/component/app-sidebar";
import { getSessionUsername } from "@/module/user/session";
import { AppHeader } from "@/component/app-header";
import { UserProvider } from "@/module/user/user-provider";
import { getActiveScheduledUpdate } from "@/module/scheduled-update/repository";
import { DailyUpdateStatusProvider } from "@/module/scheduled-update/daily-update-status";

export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUsername();
  if (!user) redirect("/login");
  const activeRun = await getActiveScheduledUpdate();
  return <UserProvider user={user}><DailyUpdateStatusProvider initialRunning={Boolean(activeRun)}><div className="app-shell"><AppSidebar /><main className="main-content"><AppHeader />{children}</main></div></DailyUpdateStatusProvider></UserProvider>;
}
