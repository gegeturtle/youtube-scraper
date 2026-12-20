"use client";
import { useCallback, useEffect, useState } from "react";
import { PageHeading } from "@/component/page-heading";
import { useToast } from "@/component/toast";
import { DailyUpdateGuardedButton } from "@/component/daily-update-guarded-button";
import { HISTORY_DESCRIPTION } from "@/module/scheduled-update/constants";
import { useDailyUpdateStatus } from "@/module/scheduled-update/daily-update-status";
import { HistoryControls } from "@/module/scheduled-update/history-controls";

export type ScheduledRun = {
  id: string;
  source: string;
  status: string;
  started_at: string | Date;
  completed_at: string | Date | null;
  summary_id: string | null;
  error_message: string | null;
  channel_count: number;
  channels_processed: number;
  channels_succeeded: number;
  channels_failed: number;
  videos_fetched: number;
  requests_total: number;
  requests_succeeded: number;
  requests_failed: number;
  requests_running: number;
  retry_count: number;
  youtube_requests_failed: number;
  errors: number;
  activity: string;
};

function dateLabel(value: string | Date) {
  return new Intl.DateTimeFormat("en", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) + " WIB";
}

function RunStat({ label, value }: { label: string; value: string | number }) {
  return <span className="history-stat"><strong>{value}</strong> {label}</span>;
}

function elapsedLabel(startedAt: string | Date, completedAt: string | Date | null) {
  if (!completedAt) return null;
  const seconds = Math.max(0, Math.floor((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return hours ? `${hours}h ${minutes}m ${remainingSeconds}s` : minutes ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`;
}

function runReport(run: ScheduledRun) {
  if (isActiveRun(run)) return run.activity;

  const elapsed = elapsedLabel(run.started_at, run.completed_at);
  const result = run.status === "failed" && run.error_message ? run.error_message : run.activity;
  return elapsed ? `${elapsed} elapsed · ${result}` : result;
}

function isActiveRun(run: ScheduledRun) {
  return run.status === "pending" || run.status === "running";
}

function HistoryRun({ run }: { run: ScheduledRun }) {
  const mock = run.source === "mock";
  const active = isActiveRun(run);
  const report = runReport(run);
  const status = run.status === "partial" ? "Finished with errors" : run.status;
  const analysisSuccess = run.requests_total
    ? Math.round(run.requests_succeeded / run.requests_total * 100)
    : 0;

  return (
    <article className="history-row history-run">
      <div className="history-run-content">
        <header className="history-run-top">
          <div className="history-run-heading">
            <span className={`history-source ${mock ? "mock" : "scheduled"}`}>
              <span className="history-source-icon" aria-hidden="true">{mock ? "⚗︎" : "◷"}</span>
              {mock ? "Mock" : "Scheduled"}
            </span>
            <time dateTime={new Date(run.started_at).toISOString()}>{dateLabel(run.started_at)}</time>
          </div>
          <span className={`history-status status-${run.status}`}>{status}</span>
        </header>

        <p className="history-activity" title={report}>
          {active && <span className="history-activity-dot" aria-hidden="true" />}
          <span className="history-activity-text">{report}</span>
        </p>

        <footer className="history-run-footer">
          <div className="history-stats">
            <RunStat label="channels processed" value={`${run.channels_processed}/${run.channel_count}`} />
            <RunStat label="videos fetched" value={run.videos_fetched} />
            <RunStat label="analysis success" value={`${analysisSuccess}%`} />
            <RunStat label="errors" value={run.errors} />
            <RunStat label="retries" value={run.retry_count} />
          </div>
          <HistoryControls runId={run.id} runActive={active} />
        </footer>
      </div>
    </article>
  );
}

export function HistoryView({ initialRuns }: { initialRuns: ScheduledRun[] }) {
  const [runs, setRuns] = useState(initialRuns);
  const [starting, setStarting] = useState(false);
  const { showToast } = useToast();
  const { markRunning, refresh: refreshDailyUpdate } = useDailyUpdateStatus();
  const historyHasActiveRun = runs.some(isActiveRun);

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
        id: data.id, source: "mock", status: "pending", started_at: now, completed_at: null, summary_id: null, error_message: null,
        channel_count: 0, channels_processed: 0, channels_succeeded: 0, channels_failed: 0,
        videos_fetched: 0, requests_total: 0, requests_succeeded: 0, requests_failed: 0,
        requests_running: 0, retry_count: 0, youtube_requests_failed: 0, errors: 0, activity: "Starting the daily update",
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
    <PageHeading title="History" description={HISTORY_DESCRIPTION} action={<DailyUpdateGuardedButton pending={starting} runningOverride={historyHasActiveRun} onClick={startMockRun}>{starting ? "Starting..." : "Mock schedule"}</DailyUpdateGuardedButton>} />
    <section className="page-content">
      <div className="history-list">
        {runs.length ? runs.map((run) => <HistoryRun key={run.id} run={run} />) : (
          <div className="empty-state">
            <h3>No scheduled runs yet</h3>
            <p>Daily scheduled and mock runs will appear here.</p>
          </div>
        )}
      </div>
    </section>
  </>;
}
