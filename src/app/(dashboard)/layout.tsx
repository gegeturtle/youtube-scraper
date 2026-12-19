import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppSidebar } from "@/component/app-sidebar";
import { getSessionUserId } from "@/lib/session";

export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  if (!(await getSessionUserId())) redirect("/login");
  return <div className="app-shell"><AppSidebar /><main className="main-content">{children}</main></div>;
}
