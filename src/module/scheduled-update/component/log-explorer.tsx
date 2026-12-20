import { useId, useRef, useState } from "react";
import { FloatingScrollbar } from "@/component/floating-scrollbar";

type LogEntry = {
  request_id: string;
  provider: string;
  created_at: string | null;
  status: string | null;
  detail: string | null;
  channel_title: string | null;
  channel_run_id: string | null;
  video_id: string | null;
  model: string | null;
  http_status: number | null;
  prompt: string | null;
  response_text: string | null;
  error_message: string | null;
};

export type RunLogs = {
  run: {
    id: string;
    source: string;
    status: string;
    started_at: string;
    completed_at: string | null;
    workflow_run_id: string | null;
    error_message: string | null;
  };
  logs: LogEntry[];
};

const statusLabels = {
  success: "Success",
  failed: "Failed",
  partial: "Partial success",
  running: "Running",
  pending: "Pending",
  skipped: "Skipped",
};

type LogStatus = keyof typeof statusLabels;
type LogNode = {
  id: string;
  title: string;
  status: LogStatus;
  children: LogNode[];
  entry?: LogEntry;
};

const stageLabels: Record<string, string> = {
  relevance: "Relevance check",
  analysis: "Video analysis",
  daily_summary_source: "Read top video",
  daily_summary_synthesis: "Write daily summary",
};

function entryStatus(entry: LogEntry): LogStatus {
  if (entry.status === "skipped") return "skipped";
  if (entry.error_message || entry.status === "failed") return "failed";
  if (entry.http_status != null && (entry.http_status < 200 || entry.http_status >= 300)) return "failed";
  if (entry.http_status != null || entry.status === "succeeded" || entry.status === "completed") return "success";
  if (entry.status === "running") return "running";
  return entry.provider === "youtube" ? "failed" : "pending";
}

function parentStatus(own: LogStatus, children: LogNode[]): LogStatus {
  const succeeded = children.some(({ status }) => status === "success" || status === "partial");
  const failed = children.some(({ status }) => status === "failed" || status === "partial");
  if (own === "partial" || (succeeded && (failed || own === "failed"))) return "partial";
  if (own === "failed" || own === "running") return own;
  if (children.some(({ status }) => status === "running")) return "running";
  if (failed) return "failed";
  return succeeded ? "success" : own;
}

function requestTitle(entry: LogEntry) {
  if (entry.provider === "youtube") {
    if (entry.detail?.includes("/playlistItems")) return "Fetch uploads";
    if (entry.detail?.includes("/videos")) return "Fetch video details";
    return "YouTube request";
  }
  const stage = entry.detail || "Gemini request";
  return stageLabels[stage] ?? stage;
}

function buildTree({ run, logs }: RunLogs): LogNode {
  const requestsByChannel = new Map<string, LogNode[]>();
  const summaryRequests: LogNode[] = [];
  for (const entry of logs) {
    if (entry.provider === "workflow") continue;
    const node = {
      id: `${entry.provider}-${entry.request_id}`,
      title: requestTitle(entry),
      status: entryStatus(entry),
      children: [],
      entry,
    };
    if (entry.channel_run_id) {
      const requests = requestsByChannel.get(entry.channel_run_id) ?? [];
      requests.push(node);
      requestsByChannel.set(entry.channel_run_id, requests);
    } else {
      summaryRequests.push(node);
    }
  }

  const children: LogNode[] = logs.filter(({ provider }) => provider === "workflow").map((entry) => {
    const requests = requestsByChannel.get(entry.request_id) ?? [];
    return {
      id: `channel-${entry.request_id}`,
      title: entry.channel_title ?? "Channel update",
      status: parentStatus(entryStatus(entry), requests),
      children: requests,
      entry,
    };
  });
  if (summaryRequests.length) {
    children.push({
      id: "summary",
      title: "Daily summary generation",
      status: parentStatus("pending", summaryRequests),
      children: summaryRequests,
    });
  }

  const runStatus: LogStatus = run.status === "completed" ? "success"
    : run.status === "partial" ? "partial"
    : run.status === "failed" ? "failed"
    : run.status === "running" ? "running" : "pending";
  return {
    id: "run",
    title: run.source === "mock" ? "Mock update" : "Scheduled update",
    status: parentStatus(runStatus, children),
    children,
  };
}

function StatusTag({ status }: { status: LogStatus }) {
  return <span className={`log-explorer-status is-${status}`}>{statusLabels[status]}</span>;
}

function LogBranch({ node, selected, select }: {
  node: LogNode;
  selected: string;
  select: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(node.id === "run");
  const hasChildren = node.children.length > 0;
  return (
    <li>
      <div className="log-explorer-row">
        {hasChildren ? (
          <button type="button" className="log-explorer-toggle" aria-expanded={expanded}
            aria-label={`${expanded ? "Collapse" : "Expand"} ${node.title}`}
            onClick={() => setExpanded(!expanded)}>
            {expanded ? "▾" : "▸"}
          </button>
        ) : <span className="log-explorer-leaf" aria-hidden="true">·</span>}
        <button type="button" className="log-explorer-entry" aria-current={selected === node.id ? "true" : undefined}
          onClick={() => select(node.id)} title={node.title}>
          <span className="log-explorer-entry-title">
            {node.title}
            {node.entry && node.entry.provider !== "workflow" && (
              <small>{node.entry.video_id ?? `Request #${node.entry.request_id}`}</small>
            )}
          </span>
          <StatusTag status={node.status} />
        </button>
      </div>
      {hasChildren && expanded && (
        <ul>{node.children.map((child) => <LogBranch key={child.id} node={child} selected={selected} select={select} />)}</ul>
      )}
    </li>
  );
}

function findNode(node: LogNode, id: string): LogNode | undefined {
  if (node.id === id) return node;
  for (const child of node.children) {
    const match = findNode(child, id);
    if (match) return match;
  }
}

function formatPayload(value: string) {
  try { return JSON.stringify(JSON.parse(value), null, 2); }
  catch { return value; }
}

function LogData({ label, value }: { label: string; value: string | null | undefined }) {
  return value ? <section className="log-explorer-data"><h4>{label}</h4><pre>{formatPayload(value)}</pre></section> : null;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "medium",
  }).format(new Date(value)) + " WIB";
}

export function LogExplorer({ data }: { data: RunLogs }) {
  const [selected, setSelected] = useState("run");
  const treeId = useId();
  const treeRef = useRef<HTMLElement>(null);
  const treeContentRef = useRef<HTMLUListElement>(null);
  const root = buildTree(data);
  const node = findNode(root, selected) ?? root;
  const entry = node.entry;
  const run = node.id === "run" ? data.run : undefined;
  const timestamp = run?.started_at ?? entry?.created_at;

  return (
    <div className="log-explorer">
      <div className="log-explorer-tree-pane">
        <nav id={treeId} ref={treeRef} className="log-explorer-tree" aria-label="Run processes and requests">
          <ul ref={treeContentRef}><LogBranch node={root} selected={node.id} select={setSelected} /></ul>
        </nav>
        <FloatingScrollbar scrollRef={treeRef} contentRef={treeContentRef} controls={treeId} label="Process tree scroll" />
      </div>
      <section className="log-explorer-detail" aria-label="Selected log details" tabIndex={0}>
        <header><h3>{node.title}</h3><StatusTag status={node.status} /></header>
        <dl className="log-explorer-meta">
          {timestamp && <div><dt>{run ? "Started" : "Recorded"}</dt><dd>{formatTime(timestamp)}</dd></div>}
          {run?.completed_at && <div><dt>Finished</dt><dd>{formatTime(run.completed_at)}</dd></div>}
          {entry && <div><dt>{entry.provider === "workflow" ? "Process" : "Request"}</dt><dd>{entry.provider} · #{entry.request_id}</dd></div>}
          {entry?.model && <div><dt>Model</dt><dd>{entry.model}</dd></div>}
          {entry?.video_id && <div><dt>Video ID</dt><dd>{entry.video_id}</dd></div>}
          {entry?.http_status != null && <div><dt>HTTP status</dt><dd>{entry.http_status}</dd></div>}
          {(run?.workflow_run_id || (entry?.provider === "workflow" && entry.detail)) &&
            <div><dt>Workflow ID</dt><dd>{run?.workflow_run_id ?? entry?.detail}</dd></div>}
          {node.children.length > 0 && <div><dt>Direct steps</dt><dd>{node.children.length}</dd></div>}
        </dl>
        <LogData label="Error" value={run?.error_message ?? entry?.error_message} />
        <LogData label="Request URL" value={entry?.provider === "youtube" ? entry.detail : null} />
        <LogData label="Request payload" value={entry?.prompt} />
        <LogData label="Provider response" value={entry?.response_text} />
      </section>
    </div>
  );
}
