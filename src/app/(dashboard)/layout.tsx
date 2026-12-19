import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppSidebar } from "@/component/app-sidebar";
import { getSessionUsername } from "@/module/user/session";
import { AppHeader } from "@/component/app-header";
import { UserProvider } from "@/module/user/user-provider";

export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUsername();
  if (!user) redirect("/login");
  return <UserProvider user={user}><div className="app-shell"><AppSidebar /><main className="main-content"><AppHeader />{children}</main></div></UserProvider>;
}
