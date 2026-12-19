"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RankingTriggerButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function triggerRanking() {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/ranking", { method: "GET", cache: "no-store" });
      const result = await response.json() as { created?: boolean; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not calculate ranking.");
      setMessage(result.created ? "Today's ranking was saved." : "Today's ranking was updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not calculate ranking.");
    } finally {
      setPending(false);
    }
  }

  return <div className="ranking-trigger">
    <button className="outline-button" type="button" onClick={triggerRanking} disabled={pending}>
      <span className="icon" aria-hidden="true">â†»</span>{pending ? "Refreshing…" : "Refresh Summary"}
    </button>
    <span className="ranking-trigger-message" aria-live="polite">{message}</span>
  </div>;
}
