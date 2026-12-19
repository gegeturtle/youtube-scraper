"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/component/toast";
import { DailyUpdateGuardedButton } from "@/component/daily-update-guarded-button";
import { DAILY_UPDATE_BUSY_MESSAGE } from "@/module/scheduled-update/constants";
import { useDailyUpdateStatus } from "@/module/scheduled-update/daily-update-status";

export function RankingTriggerButton() {
  const router = useRouter();
  const { showToast } = useToast();
  const { markRunning, refresh } = useDailyUpdateStatus();
  const [pending, setPending] = useState(false);

  async function triggerRanking() {
    setPending(true);
    try {
      const response = await fetch("/api/ranking", { method: "GET", cache: "no-store" });
      const result = await response.json() as { created?: boolean; error?: string; summary?: { content?: string | null } };
      if (!response.ok) throw new Error(result.error || "Could not calculate ranking.");
      showToast({
        title: result.summary?.content ? result.created ? "Summary generated" : "Summary refreshed" : "Ranking refreshed",
        description: result.summary?.content ? "Today’s overview is ready from the top-ranked videos." : "No ranked videos were available to generate an overview.",
        variant: "success",
      });
      router.refresh();
    } catch (error) {
      if (error instanceof Error && error.message.includes(DAILY_UPDATE_BUSY_MESSAGE)) {
        markRunning();
        void refresh();
      }
      showToast({ title: "Could not refresh summary", description: error instanceof Error ? error.message : "Please try again.", variant: "error" });
    } finally {
      setPending(false);
    }
  }

  return <div className="ranking-trigger">
    <DailyUpdateGuardedButton pending={pending} onClick={triggerRanking}>
      <span className="icon" aria-hidden="true">↻</span>{pending ? "Refreshing…" : "Refresh Summary"}
    </DailyUpdateGuardedButton>
  </div>;
}
