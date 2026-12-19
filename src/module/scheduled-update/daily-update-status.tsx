"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type DailyUpdateStatus = { isRunning: boolean; refresh: () => Promise<void>; markRunning: () => void };
const DailyUpdateContext = createContext<DailyUpdateStatus | null>(null);

export function DailyUpdateStatusProvider({ initialRunning, children }: { initialRunning: boolean; children: ReactNode }) {
  const [isRunning, setIsRunning] = useState(initialRunning);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/schedules/active", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      setIsRunning(Boolean(data.isRunning));
    } catch { /* Keep the last known state and retry on the next poll. */ }
  }, []);
  const markRunning = useCallback(() => setIsRunning(true), []);

  useEffect(() => {
    const timer = window.setInterval(() => { void refresh(); }, 2500);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return <DailyUpdateContext.Provider value={{ isRunning, refresh, markRunning }}>{children}</DailyUpdateContext.Provider>;
}

export function useDailyUpdateStatus() {
  const context = useContext(DailyUpdateContext);
  if (!context) throw new Error("useDailyUpdateStatus must be used inside DailyUpdateStatusProvider.");
  return context;
}
