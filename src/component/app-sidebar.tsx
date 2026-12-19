import Link from "next/link";
import type { User } from "@/module/user/schema";

const items = [["/", "Digest", "▦"], ["/channels", "Channels", "◉"], ["/history", "History", "↺"]];

export function AppSidebar({ user }: { user: User }) {
  return <aside className="sidebar">
    <Link className="brand" href="/"><span className="brand-mark">▶</span><span>dev<span className="brand-accent">digest</span></span></Link>
    <div className="workspace-label">YOUR WORKSPACE <button className="workspace-switch" aria-label="Switch workspace">⌄</button></div>
    <nav className="nav" aria-label="Primary navigation">{items.map(([href, label, icon]) => <Link key={href} href={href} className="nav-item"><span className="icon" aria-hidden="true">{icon}</span>{label}{href === "/" && <span className="nav-count">24</span>}</Link>)}</nav>
    <div className="sidebar-rule" /><div className="workspace-label">SAVED FILTERS <button className="plus-button" aria-label="Add saved filter">+</button></div>
    <div className="saved-filters"><button><span className="filter-dot purple" />AI coding tools</button><button><span className="filter-dot green" />MCP &amp; agents</button><button><span className="filter-dot blue" />Frontend weekly</button></div>
    <div className="sidebar-footer"><div className="sync-status"><span className="status-dot" />All sources synced</div><div className="user-row"><div className="avatar">{user.username.slice(0, 2).toUpperCase()}</div><div><strong>{user.username}</strong><small>Dev Digest account</small></div><form action="/logout" method="post"><button className="logout-button" type="submit">Log out</button></form></div></div>
  </aside>;
}
