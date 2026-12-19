"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const EDGE = 8;
const MIN_THUMB = 36;

export function FloatingScrollbar() {
  const [metrics, setMetrics] = useState({ top: 0, height: 0, track: 0, scrollable: 0, scrollY: 0 });
  const [visible, setVisible] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragOffset = useRef<number | null>(null);
  const thumbRef = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const root = document.documentElement;
    const track = window.innerHeight;
    const scrollable = Math.max(0, root.scrollHeight - track);
    const height = scrollable === 0 ? track : Math.max(MIN_THUMB, (track / root.scrollHeight) * track);
    const top = scrollable === 0 ? 0 : (window.scrollY / scrollable) * (track - height);
    setMetrics({ top, height, track, scrollable, scrollY: window.scrollY });
  }, []);

  const showBriefly = useCallback(() => {
    setVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setVisible(false), 900);
  }, []);

  useEffect(() => {
    const initialMeasure = window.requestAnimationFrame(measure);
    const onScroll = () => { measure(); showBriefly(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    observer.observe(document.documentElement);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      observer.disconnect();
      window.cancelAnimationFrame(initialMeasure);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [measure, showBriefly]);

  const scrollToPointer = useCallback((clientY: number, offset: number) => {
    const { track, height, scrollable } = metrics;
    const thumbTravel = track - height;
    if (scrollable <= 0 || thumbTravel <= 0) return;
    const thumbTop = Math.min(thumbTravel, Math.max(0, clientY - offset));
    window.scrollTo({ top: (thumbTop / thumbTravel) * scrollable, behavior: "instant" });
    showBriefly();
  }, [metrics, showBriefly]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (dragOffset.current !== null) scrollToPointer(event.clientY, dragOffset.current);
    };
    const onUp = () => { dragOffset.current = null; };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); };
  }, [scrollToPointer]);

  if (metrics.scrollable <= 0) return null;

  return <div className={`floating-scrollbar ${visible ? "is-visible" : ""}`} style={{ top: EDGE, height: `calc(100dvh - ${EDGE * 2}px)` }}>
    <div className="floating-scrollbar-thumb" ref={thumbRef} role="scrollbar" aria-label="Page scroll" aria-controls="main-content" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={Math.round(metrics.scrollable)} aria-valuenow={Math.round(metrics.scrollY)} tabIndex={0} style={{ height: metrics.height, transform: `translateY(${metrics.top}px)` }} onPointerDown={(event) => {
      event.preventDefault();
      (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
      const bounds = event.currentTarget.getBoundingClientRect();
      dragOffset.current = event.clientY - bounds.top;
      showBriefly();
    }} onKeyDown={(event) => {
      const page = window.innerHeight * 0.9;
      const actions: Record<string, number> = { ArrowDown: window.scrollY + 40, ArrowUp: window.scrollY - 40, PageDown: window.scrollY + page, PageUp: window.scrollY - page, Home: 0, End: metrics.scrollable };
      if (event.key in actions) { event.preventDefault(); window.scrollTo({ top: actions[event.key], behavior: "smooth" }); }
    }} />
  </div>;
}
