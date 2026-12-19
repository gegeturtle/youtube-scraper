export function AppHeader({ title }: { title: string }) {
  return <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>{title}</strong></div><div className="top-actions"><button className="icon-button" aria-label="Notifications">♧<span className="notification-dot" /></button><button className="avatar small" aria-label="Account">AM</button></div></header>;
}
