"use client";
import { useState } from "react";

type LogEntry = {
  request_id: string; provider: string; created_at: string; status: string | null; detail: string;
  channel_title: string | null; video_id: string | null; model: string | null; http_status: number | null;
  prompt: string | null; response_text: string | null; error_message: string | null;
};

function formatRequest(request: string) {
  try { return JSON.stringify(JSON.parse(request), null, 2); }
  catch { return request; }
}

export function HistoryControls({ runId }: { runId: string }) {
  const [logs, setLogs] = useState<LogEntry[] | null>(null);
  const [loading, setLoading] = useState(false);

  async function toggleLogs() {
    if (logs) { setLogs(null); return; }
    setLoading(true);
    try {
      const response = await fetch(`/api/schedules/history/${runId}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load run logs.");
      setLogs(data.logs ?? []);
    } catch (error) {
      setLogs([{ request_id: "load-error", provider: "history", created_at: new Date().toISOString(), status: "error", detail: "Could not load request logs.", channel_title: null, video_id: null, model: null, http_status: null, prompt: null, response_text: null, error_message: error instanceof Error ? error.message : "Request failed." }]);
    } finally {
      setLoading(false);
    }
  }

  return <div className="history-log-wrap"><button type="button" className="outline-button history-log-button" onClick={toggleLogs} disabled={loading}>{loading ? "Loading logs..." : logs ? "Hide run logs" : "View run logs"}</button>{logs && <div className="history-logs">{logs.length ? logs.map((log) => <article className="history-log" key={`${log.provider}-${log.request_id}`}>
    <header><span>{log.provider}</span><time>{new Date(log.created_at).toLocaleString()}</time><strong>{log.channel_title ? `${log.channel_title} - ` : ""}{log.detail}{log.video_id ? ` - ${log.video_id}` : ""}</strong><span className="history-log-result">{log.status ?? "no response"}{log.http_status ? ` - HTTP ${log.http_status}` : ""}</span></header>
    {log.model ? <p className="history-log-model">Model: {log.model} - request #{log.request_id}</p> : <p className="history-log-model">Request #{log.request_id}</p>}
    {log.prompt && <details><summary>Full request payload</summary><pre>{formatRequest(log.prompt)}</pre></details>}
    {log.response_text && <details><summary>Provider response</summary><pre>{log.response_text}</pre></details>}
    {log.error_message && <details open><summary>Error</summary><pre>{log.error_message}</pre></details>}
  </article>) : <p>No provider requests were recorded for this run.</p>}</div>}</div>;
}
