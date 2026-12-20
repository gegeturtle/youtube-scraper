"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const titles: Record<string, string> = { "/": "Digest", "/channels": "Channels", "/history": "History" };

export function AppHeader() {
  const pathname = usePathname();
  useEffect(() => {
    const refresh = () => { void fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" }); };
    const interval = window.setInterval(refresh, 10 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, []);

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
        <form action="/logout" method="post">
          <button className="outline-button" type="submit">Log out</button>
        </form>
      </header>
    </div>
  );
}
