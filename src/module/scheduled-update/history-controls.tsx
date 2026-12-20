"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogExplorer, type RunLogs } from "@/module/scheduled-update/component/log-explorer";

export function HistoryControls({ runId, runActive }: { runId: string; runActive: boolean }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<RunLogs | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/schedules/history/${runId}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load run logs.");
      setData(data);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load run logs.");
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    if (!open) return;
    const initial = window.setTimeout(() => { void fetchLogs(); }, 0);
    const timer = runActive ? window.setInterval(() => { void fetchLogs(); }, 5000) : undefined;
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [fetchLogs, open, runActive]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  function openLogs() {
    setOpen(true);
    setData(null);
    setError("");
    setLoading(true);
  }

  return <>
    <button
      type="button"
      className="history-log-button"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={openLogs}
    >
      View full log <span aria-hidden="true">→</span>
    </button>
    {open && (
      <dialog ref={dialogRef} className="history-modal history-log-modal" aria-labelledby={`history-modal-title-${runId}`}
        onCancel={(event) => { event.preventDefault(); setOpen(false); }}
        onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
        <header className="history-modal-header">
          <div>
            <h2 id={`history-modal-title-${runId}`}>Full process log</h2>
            {runActive && <p>Updates every 5 seconds while this run is active.</p>}
          </div>
          <button type="button" className="history-modal-close" onClick={() => setOpen(false)} aria-label="Close full process log">×</button>
        </header>
        {loading && !data && <p className="history-modal-state" role="status">Loading process logs...</p>}
        {error && <p className="history-modal-error" role="alert">{error}</p>}
        {data && <LogExplorer data={data} />}
        <footer className="history-modal-footer">
          <span>{data?.logs.filter(({ provider }) => provider !== "workflow").length ?? 0} requests</span>
          <button type="button" className="outline-button" onClick={() => void fetchLogs()} disabled={loading}>Refresh logs</button>
          <button type="button" className="outline-button" onClick={() => setOpen(false)}>Close</button>
        </footer>
      </dialog>
    )}
  </>;
}
