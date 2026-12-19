"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCurrentUser } from "@/module/user/user-provider";

const items = [["/", "Digest", "▦"], ["/channels", "Channels", "◉"], ["/history", "History", "↺"]];

export function AppSidebar() {
  const user = useCurrentUser();
  const pathname = usePathname();
  return <aside className="sidebar">
    <Link className="brand" href="/"><span className="brand-mark">▶</span><span>dev<span className="brand-accent">digest</span></span></Link>
    <div className="workspace-label">YOUR WORKSPACE <button className="workspace-switch" aria-label="Switch workspace">⌄</button></div>
    <nav className="nav" aria-label="Primary navigation">{items.map(([href, label, icon]) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={`nav-item ${pathname === href ? "active" : ""}`}><span className="icon" aria-hidden="true">{icon}</span>{label}{href === "/" && <span className="nav-count">24</span>}</Link>)}</nav>
    <div className="sidebar-footer"><div className="sync-status"><span className="status-dot" />All sources synced</div><div className="user-row"><div className="avatar">{user.username.slice(0, 2).toUpperCase()}</div><div><strong>{user.username}</strong><small>Dev Digest account</small></div><form action="/logout" method="post"><button className="logout-button" type="submit">Log out</button></form></div></div>
  </aside>;
}
