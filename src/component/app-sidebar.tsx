"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useDailyUpdateStatus } from "@/module/scheduled-update/daily-update-status";

type SidebarCounts = { digest: number; channels: number; history: number };

const items = [
  { href: "/", label: "Digest", icon: "▦", count: "digest" },
  { href: "/channels", label: "Channels", icon: "◉", count: "channels" },
  { href: "/history", label: "History", icon: "↺", count: "history" },
] as const;

const contacts = [
  {
    label: "GitHub",
    href: "https://github.com/gegeturtle",
    path: "M12 .8a11.2 11.2 0 0 0-3.54 21.83c.56.1.77-.24.77-.54v-2.08c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.71 2.62 1.22 3.26.93.1-.73.4-1.23.72-1.51-2.5-.29-5.12-1.25-5.12-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.51-1.43.11-2.98 0 0 .95-.3 3.08 1.15a10.7 10.7 0 0 1 5.6 0c2.14-1.45 3.08-1.15 3.08-1.15.62 1.55.23 2.7.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.77 1.03.77 2.08v3.1c0 .3.2.65.77.54A11.2 11.2 0 0 0 12 .8Z",
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/gerdiakbar/",
    path: "M20.5 2h-17A1.5 1.5 0 0 0 2 3.5v17A1.5 1.5 0 0 0 3.5 22h17a1.5 1.5 0 0 0 1.5-1.5v-17A1.5 1.5 0 0 0 20.5 2ZM8 19H5V9.5h3ZM6.5 8.2a1.73 1.73 0 1 1 0-3.46 1.73 1.73 0 0 1 0 3.46ZM19 19h-3v-4.6c0-1.1-.03-2.53-1.55-2.53-1.55 0-1.79 1.2-1.79 2.45V19h-3V9.5h2.88v1.3h.04a3.15 3.15 0 0 1 2.83-1.55c3.03 0 3.59 2 3.59 4.6Z",
  },
  {
    label: "Email",
    href: "mailto:gerdiakbar@gmail.com",
    path: "M3 4h18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v1l9 5.6L21 7V6l-9 5.6L3 6Z",
  },
  {
    label: "WhatsApp",
    href: "https://wa.me/6289656537547",
    path: "M12 2a9.9 9.9 0 0 0-8.6 14.8L2 22l5.3-1.4A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.4-1.3l-.3-.2-2.7.7.7-2.6-.2-.4A8 8 0 1 1 12 20Zm4.5-6c-.25-.13-1.47-.73-1.7-.81-.22-.08-.38-.12-.55.12-.16.25-.64.81-.78.98-.15.16-.29.18-.54.06-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.42.08-.16.04-.31-.02-.43l-.77-1.85c-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.43.06-.66.31-.22.25-.87.85-.87 2.07s.89 2.4 1.01 2.56c.13.16 1.75 2.67 4.24 3.75.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.47-.07 1.46-.6 1.67-1.18.2-.58.2-1.08.14-1.18-.06-.11-.22-.17-.46-.29Z",
  },
] as const;

const motionQuery = "(prefers-reduced-motion: reduce)";
const front = "rotate3d(0, 1, 0, 0deg)";

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function SidebarContacts({ expanded }: { expanded: boolean }) {
  const [visibleIndex, setVisibleIndex] = useState(0);
  const currentIndex = useRef(0);
  const iconRef = useRef<SVGSVGElement>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia(motionQuery).matches,
    () => true,
  );

  useEffect(() => {
    const icon = iconRef.current;
    if (!icon) return;

    const duration = Number(getComputedStyle(icon).getPropertyValue("--sidebar-transition-ms")) || 160;
    let animation: Animation | undefined;
    let stopped = false;

    function select(index: number) {
      currentIndex.current = index;
      setVisibleIndex(index);
    }

    async function turn(transform: string, opacity: number, milliseconds: number) {
      if (stopped || !icon) return false;
      const current = getComputedStyle(icon);
      const active = icon.animate(
        [{ transform: current.transform, opacity: current.opacity }, { transform, opacity }],
        { duration: milliseconds, easing: "ease-in-out", fill: "forwards" },
      );
      animation = active;
      try {
        await active.finished;
      } catch {
        return false;
      }
      if (stopped) return false;
      icon.style.transform = transform;
      icon.style.opacity = String(opacity);
      active.cancel();
      animation = undefined;
      return true;
    }

    async function animateContacts() {
      if (!icon) return;
      if (reducedMotion) {
        icon.style.transform = front;
        icon.style.opacity = "1";
        select(0);
        return;
      }

      if (expanded && currentIndex.current !== 0) {
        if (!await turn("rotateY(90deg)", 0, duration / 2)) return;
        select(0);
        await turn(front, 1, duration / 2);
        return;
      }

      if (!await turn(front, 1, duration) || expanded) return;

      while (!stopped) {
        const direction = Math.random() * Math.PI * 2;
        const axis = `${Math.cos(direction)}, ${Math.sin(direction)}, 0`;
        if (!await turn(`rotate3d(${axis}, 90deg)`, 0, 1050)) return;
        const offset = 1 + Math.floor(Math.random() * (contacts.length - 1));
        select((currentIndex.current + offset) % contacts.length);
        icon.style.transform = `rotate3d(${axis}, -90deg)`;
        if (!await turn(`rotate3d(${axis}, 0deg)`, 1, 1050)) return;
      }
    }

    const frame = requestAnimationFrame(() => { void animateContacts(); });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      if (animation) {
        const current = getComputedStyle(icon);
        icon.style.transform = current.transform;
        icon.style.opacity = current.opacity;
        animation.cancel();
      }
    };
  }, [expanded, reducedMotion]);

  return (
    <nav className="sidebar-footer sidebar-contacts" aria-label="Credits and contact">
      {[contacts[visibleIndex], ...contacts.slice(1)].map(({ label, href, path }, slot) => (
        <a key={slot} href={href} aria-label={label} title={label}
          target={href.startsWith("https://") ? "_blank" : undefined}
          rel={href.startsWith("https://") ? "noopener noreferrer" : undefined}
          aria-hidden={slot > 0 && !expanded ? true : undefined}
          tabIndex={slot > 0 && !expanded ? -1 : undefined}>
          <svg ref={slot === 0 ? iconRef : undefined} viewBox="0 0 24 24"
            width="24" height="24" fill="currentColor" aria-hidden="true">
            <path d={path} />
          </svg>
        </a>
      ))}
    </nav>
  );
}

export function AppSidebar({ initialCounts }: { initialCounts: SidebarCounts }) {
  const pathname = usePathname();
  const { isRunning } = useDailyUpdateStatus();
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [counts, setCounts] = useState<SidebarCounts | null>(null);
  const expanded = pinned || hovered || focused;
  const totals = counts ?? initialCounts;

  useEffect(() => {
    if (!expanded) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/sidebar-counts", { signal: controller.signal, cache: "no-store" });
        if (response.ok) {
          const nextCounts: SidebarCounts = await response.json();
          if (!controller.signal.aborted) setCounts(nextCounts);
        }
      } catch { /* Keep the last count if the refresh is interrupted. */ }
    }
    void refresh();
    return () => controller.abort();
  }, [expanded, initialCounts, isRunning, pathname]);

  return (
    <div className="sidebar-rail">
      <aside
        className="sidebar workspace-sidebar"
        data-expanded={expanded}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
        onPointerLeave={() => setHovered(false)}
        onFocusCapture={(event) => { if (event.target.matches(":focus-visible")) setFocused(true); }}
        onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          setPinned(false);
          setFocused(false);
          setHovered(false);
        }}
      >
        <button className="brand sidebar-brand" type="button" aria-label="Keep sidebar open"
          aria-pressed={pinned} onClick={() => setPinned(!pinned)}>
          <Image className="sidebar-brand-icon" src="/dev-digest-play-bracket-icon.svg" width={24} height={24} alt="" />
          <span className="sidebar-label" aria-hidden="true">dev<span className="brand-accent">digest</span></span>
        </button>

        <nav className="nav" aria-label="Primary navigation">
          {items.map(({ href, label, icon, count }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
              aria-label={`${label}, ${totals[count]}`}
              className={`nav-item${pathname === href ? " active" : ""}`}
              onClick={() => setPinned(false)}>
              <span className="icon" aria-hidden="true">{icon}</span>
              <span className="sidebar-label" aria-hidden="true">{label}</span>
              <span className="nav-count sidebar-label" aria-hidden="true">{totals[count].toLocaleString("en-US")}</span>
            </Link>
          ))}
        </nav>

        <SidebarContacts expanded={expanded} />
      </aside>
    </div>
  );
}
