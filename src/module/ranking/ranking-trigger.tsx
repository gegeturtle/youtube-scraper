"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/component/toast";

export function RankingTriggerButton() {
  const router = useRouter();
  const { showToast } = useToast();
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
      showToast({ title: "Could not refresh summary", description: error instanceof Error ? error.message : "Please try again.", variant: "error" });
    } finally {
      setPending(false);
    }
  }

  return <div className="ranking-trigger">
    <button className="outline-button" type="button" onClick={triggerRanking} disabled={pending}>
      <span className="icon" aria-hidden="true">↻</span>{pending ? "Refreshing…" : "Refresh Summary"}
    </button>
  </div>;
}
