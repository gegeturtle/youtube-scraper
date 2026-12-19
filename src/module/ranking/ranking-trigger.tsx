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
      const result = await response.json() as { created?: boolean; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not calculate ranking.");
      showToast({ title: result.created ? "Summary generated" : "Summary refreshed", description: "Today’s video rankings are up to date.", variant: "success" });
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
