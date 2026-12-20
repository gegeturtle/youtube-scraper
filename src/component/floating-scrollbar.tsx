"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const EDGE = 8;
const MIN_THUMB = 36;

type FloatingScrollbarProps = {
  scrollRef?: RefObject<HTMLElement | null>;
  contentRef?: RefObject<HTMLElement | null>;
  controls?: string;
  label?: string;
};

export function FloatingScrollbar({
  scrollRef, contentRef, controls = "main-content", label = "Page scroll",
}: FloatingScrollbarProps) {
  const [metrics, setMetrics] = useState({ top: 0, height: 0, track: 0, scrollable: 0, scrollY: 0 });
  const [visible, setVisible] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragOffset = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const root = scrollRef?.current ?? document.documentElement;
    const viewport = scrollRef ? root.clientHeight : window.innerHeight;
    const track = Math.max(0, viewport - EDGE * 2);
    const scrollable = Math.max(0, root.scrollHeight - viewport);
    const height = scrollable === 0 ? track : Math.min(track, Math.max(MIN_THUMB, viewport / root.scrollHeight * track));
    const scrollY = Math.max(0, Math.min(scrollable, scrollRef ? root.scrollTop : window.scrollY));
    const top = scrollable === 0 ? 0 : scrollY / scrollable * (track - height);
    setMetrics({ top, height, track, scrollable, scrollY });
  }, [scrollRef]);

  const showBriefly = useCallback(() => {
    setVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setVisible(false), 900);
  }, []);

  useEffect(() => {
    const scroller = scrollRef?.current ?? window;
    const initialMeasure = window.requestAnimationFrame(measure);
    const onScroll = () => { measure(); showBriefly(); };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    observer.observe(scrollRef?.current ?? document.documentElement);
    if (contentRef?.current) observer.observe(contentRef.current);
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      observer.disconnect();
      window.cancelAnimationFrame(initialMeasure);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [contentRef, measure, scrollRef, showBriefly]);

  function scrollToPointer(clientY: number, offset: number) {
    const { track, height, scrollable } = metrics;
    const thumbTravel = track - height;
    const bounds = trackRef.current?.getBoundingClientRect();
    if (!bounds || thumbTravel <= 0) return;
    const thumbTop = Math.min(thumbTravel, Math.max(0, clientY - bounds.top - offset));
    const scroller = scrollRef?.current ?? window;
    scroller.scrollTo({ top: (thumbTop / thumbTravel) * scrollable, behavior: "instant" });
    showBriefly();
  }

  if (metrics.scrollable <= 0 || metrics.track <= 0) return null;

  return <div ref={trackRef} className={`floating-scrollbar ${scrollRef ? "floating-scrollbar-local" : ""} ${visible ? "is-visible" : ""}`} style={{ top: EDGE, height: metrics.track }}>
    <div className="floating-scrollbar-thumb" role="scrollbar" aria-label={label} aria-controls={controls} aria-orientation="vertical" aria-valuemin={0} aria-valuemax={Math.round(metrics.scrollable)} aria-valuenow={Math.round(metrics.scrollY)} tabIndex={0} style={{ height: metrics.height, transform: `translateY(${metrics.top}px)` }} onPointerDown={(event) => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      const bounds = event.currentTarget.getBoundingClientRect();
      dragOffset.current = event.clientY - bounds.top;
      showBriefly();
    }} onPointerMove={(event) => {
      if (dragOffset.current !== null && event.currentTarget.hasPointerCapture(event.pointerId)) {
        scrollToPointer(event.clientY, dragOffset.current);
      }
    }} onLostPointerCapture={() => {
      dragOffset.current = null;
    }} onKeyDown={(event) => {
      const page = (metrics.track + EDGE * 2) * 0.9;
      const { scrollY, scrollable } = metrics;
      const actions: Record<string, number> = { ArrowDown: scrollY + 40, ArrowUp: scrollY - 40, PageDown: scrollY + page, PageUp: scrollY - page, Home: 0, End: scrollable };
      if (Object.hasOwn(actions, event.key)) {
        event.preventDefault();
        const scroller = scrollRef?.current ?? window;
        scroller.scrollTo({ top: actions[event.key], behavior: "instant" });
      }
    }} />
  </div>;
}
