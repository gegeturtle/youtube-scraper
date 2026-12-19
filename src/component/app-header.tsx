"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useCurrentUser } from "@/module/user/user-provider";

const titles: Record<string, string> = { "/": "Digest", "/channels": "Channels", "/history": "History" };

export function AppHeader() {
  const user = useCurrentUser();
  const title = titles[usePathname()] ?? "Workspace";
  useEffect(() => {
    const refresh = () => { void fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" }); };
    const interval = window.setInterval(refresh, 10 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, []);
  return <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>{title}</strong></div><div className="top-actions"><button className="icon-button" aria-label="Notifications">♧<span className="notification-dot" /></button><button className="avatar small" aria-label={user.username}>{user.username.slice(0, 2).toUpperCase()}</button></div></header>;
}
