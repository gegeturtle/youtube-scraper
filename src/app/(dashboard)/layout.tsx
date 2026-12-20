import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppSidebar } from "@/component/app-sidebar";
import { getSessionUsername } from "@/module/user/session";
import { AppHeader } from "@/component/app-header";
import { UserProvider } from "@/module/user/user-provider";
import { getActiveScheduledUpdate } from "@/module/scheduled-update/repository";
import { DailyUpdateStatusProvider } from "@/module/scheduled-update/daily-update-status";
import { getSidebarCounts } from "@/lib/sidebar-counts";

export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUsername();
  if (!user) redirect("/login");
  const [activeRun, counts] = await Promise.all([getActiveScheduledUpdate(), getSidebarCounts()]);
  return (
    <UserProvider user={user}>
      <DailyUpdateStatusProvider initialRunning={Boolean(activeRun)}>
        <div className="app-shell">
          <AppSidebar initialCounts={counts} />
          <div className="dashboard-column">
            <AppHeader />
            <main id="main-content" className="main-content">{children}</main>
          </div>
        </div>
      </DailyUpdateStatusProvider>
    </UserProvider>
  );
}
