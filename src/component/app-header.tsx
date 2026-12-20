"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const titles: Record<string, string> = { "/": "Digest", "/channels": "Channels", "/history": "History" };

export function AppHeader() {
  const pathname = usePathname();
  return <DashboardTopbar key={pathname} title={titles[pathname] ?? "Dashboard"} />;
}

function DashboardTopbar({ title }: { title: string }) {
  const regionRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  const [pointerInRegion, setPointerInRegion] = useState(false);

  useEffect(() => {
    let lastScroll = Math.max(0, window.scrollY);

    function onScroll() {
      const scroll = Math.max(0, window.scrollY);
      const height = regionRef.current?.offsetHeight ?? 0;
      if (scroll > height && Math.abs(scroll - lastScroll) < 8) return;
      setHidden(scroll > height && scroll > lastScroll);
      setPointerInRegion(false);
      lastScroll = scroll;
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!hidden) return;

    function trackPointer(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const bounds = regionRef.current?.getBoundingClientRect();
      if (!bounds) return;
      setPointerInRegion(
        event.clientX >= bounds.left && event.clientX < bounds.right &&
        event.clientY >= bounds.top && event.clientY < bounds.bottom,
      );
    }

    function clearPointer(event: PointerEvent) {
      if (event.relatedTarget === null) setPointerInRegion(false);
    }

    window.addEventListener("pointermove", trackPointer, { passive: true });
    window.addEventListener("pointerout", clearPointer);
    return () => {
      window.removeEventListener("pointermove", trackPointer);
      window.removeEventListener("pointerout", clearPointer);
    };
  }, [hidden]);

  return (
    <div className="dashboard-topbar-region" ref={regionRef} data-hidden={hidden && !pointerInRegion}>
      <header className="topbar dashboard-topbar">
        <div className="breadcrumb"><strong>{title}</strong></div>
        <div className="top-actions">
          <a className="outline-button" href="https://gegeturtle.github.io/youtube-scraper/" target="_blank" rel="noopener noreferrer">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 6a5 5 0 0 0-5-2H3v15h4a5 5 0 0 1 5 2 5 5 0 0 1 5-2h4V4h-4a5 5 0 0 0-5 2v15" />
            </svg>
            Wiki
          </a>
          <form action="/logout" method="post">
            <button className="outline-button topbar-logout" type="submit" aria-label="Log out" title="Log out">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m4-13 5 5-5 5m-5-5h10" />
              </svg>
            </button>
          </form>
        </div>
      </header>
    </div>
  );
}
