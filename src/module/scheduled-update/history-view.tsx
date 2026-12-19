"use client";
import { useCallback, useEffect, useState } from "react";
import { PageHeading } from "@/component/page-heading";
import { useToast } from "@/component/toast";
import { HistoryControls } from "@/module/scheduled-update/history-controls";
import { useDailyUpdateStatus } from "@/module/scheduled-update/daily-update-status";
import { DailyUpdateGuardedButton } from "@/component/daily-update-guarded-button";

type ChannelRun = { id: number; channelTitle: string; status: string; errorMessage: string | null };
export type ScheduledRun = {
  id: string; source: string; scheduled_at: string | Date | null; status: string; current_stage: string;
  started_at: string | Date; completed_at: string | Date | null; summary_id: string | null; error_message: string | null;
  channels: ChannelRun[];
};

function dateLabel(value: string | Date | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("en", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) + " WIB";
}

export function HistoryView({ initialRuns }: { initialRuns: ScheduledRun[] }) {
  const [runs, setRuns] = useState(initialRuns);
  const [starting, setStarting] = useState(false);
  const { showToast } = useToast();
  const { markRunning, refresh: refreshDailyUpdate } = useDailyUpdateStatus();
  const historyHasActiveRun = runs.some((run) => run.status === "pending" || run.status === "running");

  const syncRuns = useCallback(async () => {
    try {
      const response = await fetch("/api/schedules/history", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      setRuns(data.runs ?? []);
    } catch { /* Retain the last known state and retry on the next poll. */ }
  }, []);

  useEffect(() => {
    if (!historyHasActiveRun) return;
    const timer = window.setInterval(() => { void syncRuns(); }, 2500);
    return () => window.clearInterval(timer);
  }, [historyHasActiveRun, syncRuns]);

  async function startMockRun() {
    setStarting(true);
    try {
      const response = await fetch("/api/schedules/mock", { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) { markRunning(); void refreshDailyUpdate(); }
        throw new Error(data.error ?? "Could not start mock schedule.");
      }
      markRunning();
      const now = new Date().toISOString();
      setRuns((current) => [{
        id: data.id, source: "mock", scheduled_at: now, started_at: now, completed_at: null,
        status: "pending", current_stage: "starting", summary_id: null, error_message: null, channels: [],
      }, ...current.filter((run) => run.id !== data.id)]);
      showToast({ title: "Mock schedule started", description: "History will update as channels finish.", variant: "success" });
      void refreshDailyUpdate();
      void syncRuns();
    } catch (error) {
      showToast({ title: "Could not start mock schedule", description: error instanceof Error ? error.message : "Please try again.", variant: "error" });
    } finally {
      setStarting(false);
    }
  }

  return <>
    <PageHeading title="History" description="Scheduled channel updates, summary generation, and their request logs." action={<DailyUpdateGuardedButton pending={starting} runningOverride={historyHasActiveRun} onClick={startMockRun}>{starting ? "Starting..." : "Mock schedule"}</DailyUpdateGuardedButton>} />
    <section className="page-content"><div className="history-list">{runs.length ? runs.map((run) => <article className="history-row history-run" key={run.id}>
      <div className="history-icon">Schedule</div><div className="history-run-content">
        <div className="history-run-top"><div><h3>{run.source === "mock" ? "Mock scheduled update" : "Daily scheduled update"}</h3><p>{dateLabel(run.started_at)}{run.scheduled_at ? ` - Scheduled ${dateLabel(run.scheduled_at)}` : ""}</p></div><span className={`history-status status-${run.status}`}>{run.status}</span></div>
        <div className="history-run-meta"><span>Stage: {run.current_stage.replaceAll("_", " ")}</span><span>{run.channels.length} monitored channel{run.channels.length === 1 ? "" : "s"}</span>{run.summary_id && <span>Summary #{run.summary_id}</span>}</div>
        {run.error_message && <p className="history-error">{run.error_message}</p>}
        {run.channels.length > 0 && <div className="history-channel-list">{run.channels.map((channel) => <div className="history-channel" key={channel.id}><span>{channel.channelTitle}</span><span className={`history-status status-${channel.status}`}>{channel.status}</span>{channel.errorMessage && <small>{channel.errorMessage}</small>}</div>)}</div>}
        <HistoryControls runId={run.id} />
      </div>
    </article>) : <div className="empty-state"><h3>No scheduled runs yet</h3><p>Daily scheduled and mock runs will appear here with per-channel progress.</p></div>}</div></section>
  </>;
}
