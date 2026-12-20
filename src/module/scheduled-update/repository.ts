import "server-only";
import { db } from "@/lib/db";

export type ScheduledRunSource = "scheduled" | "mock";

export async function getActiveScheduledUpdate() {
  const result = await db.query<{ id: string; source: ScheduledRunSource; status: string; current_stage: string }>(
    "SELECT id::text, source, status, current_stage FROM scheduled_update_runs WHERE status IN ('pending','running') ORDER BY started_at DESC LIMIT 1",
  );
  return result.rows[0] ?? null;
}

export async function createScheduledRun(source: ScheduledRunSource, executionId: string | null, scheduledAt: Date | null) {
  const result = await db.query<{ id: string; duplicate: boolean }>(
    `INSERT INTO scheduled_update_runs (source, execution_id, scheduled_at, status)
     VALUES ($1, $2, $3, 'pending') ON CONFLICT (execution_id) DO NOTHING RETURNING id::text, false AS duplicate`,
    [source, executionId, scheduledAt],
  );
  if (result.rows[0]) return result.rows[0];
  if (executionId) {
    const existing = await db.query<{ id: string }>("SELECT id::text FROM scheduled_update_runs WHERE execution_id=$1", [executionId]);
    if (existing.rows[0]) return { id: existing.rows[0].id, duplicate: true };
  }
  throw new Error("Could not create the scheduled update history record.");
}

export async function setScheduledRunWorkflowId(id: string, workflowRunId: string) {
  await db.query("UPDATE scheduled_update_runs SET workflow_run_id=$2 WHERE id=$1", [id, workflowRunId]);
}

export async function listScheduledRuns() {
  const result = await db.query<{
    id: string; source: ScheduledRunSource; scheduled_at: Date | null; status: string; current_stage: string;
    started_at: Date; completed_at: Date | null; summary_id: string | null; error_message: string | null;
    channel_count: number; channels_processed: number; channels_succeeded: number; channels_failed: number;
    videos_fetched: number; requests_total: number; requests_succeeded: number; requests_failed: number;
    requests_running: number; retry_count: number; youtube_requests_failed: number; active_channel_title: string | null;
    current_ai_stage: string | null; current_video_title: string | null; current_ai_status: string | null; current_youtube_url: string | null;
  }>(
    `SELECT r.id::text, r.source, r.scheduled_at, r.status, r.current_stage, r.started_at, r.completed_at,
            r.summary_id::text, r.error_message,
            COUNT(c.id)::int AS channel_count,
            COUNT(c.id) FILTER (WHERE c.status IN ('completed','failed','skipped'))::int AS channels_processed,
            COUNT(c.id) FILTER (WHERE c.status='completed')::int AS channels_succeeded,
            COUNT(c.id) FILTER (WHERE c.status='failed')::int AS channels_failed,
            COALESCE(SUM(fetch_run.videos_stored),0)::int AS videos_fetched,
            ai.requests_total, ai.requests_succeeded, ai.requests_failed, ai.requests_running, ai.retry_count,
            youtube.requests_failed AS youtube_requests_failed,
            active_channel.channel_title AS active_channel_title,
            current_ai.stage AS current_ai_stage, current_ai.video_title AS current_video_title,
            current_ai.status AS current_ai_status, current_youtube.request_url AS current_youtube_url
     FROM scheduled_update_runs r
     LEFT JOIN scheduled_update_channel_runs c ON c.scheduled_run_id=r.id
     LEFT JOIN channel_fetch_runs fetch_run ON fetch_run.id=c.fetch_run_id
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS requests_total,
              COUNT(*) FILTER (WHERE request.status='succeeded')::int AS requests_succeeded,
              COUNT(*) FILTER (WHERE request.status='failed')::int AS requests_failed,
              COUNT(*) FILTER (WHERE request.status='running')::int AS requests_running,
              COALESCE((
                SELECT SUM(attempts.attempt_count - 1)::int FROM (
                  SELECT COUNT(*)::int AS attempt_count
                  FROM video_analysis_requests retry_request
                  WHERE retry_request.fetch_run_id IN (
                    SELECT fetch_run_id FROM scheduled_update_channel_runs WHERE scheduled_run_id=r.id AND fetch_run_id IS NOT NULL
                  ) OR (r.summary_id IS NOT NULL AND retry_request.daily_ranking_summary_id=r.summary_id AND retry_request.started_at>=r.started_at)
                  GROUP BY retry_request.fetch_run_id, retry_request.daily_ranking_summary_id, retry_request.stage, retry_request.video_id
                ) attempts
              ),0)::int AS retry_count
       FROM video_analysis_requests request
       WHERE request.fetch_run_id IN (
         SELECT fetch_run_id FROM scheduled_update_channel_runs WHERE scheduled_run_id=r.id AND fetch_run_id IS NOT NULL
       ) OR (r.summary_id IS NOT NULL AND request.daily_ranking_summary_id=r.summary_id AND request.started_at>=r.started_at)
     ) ai ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*) FILTER (WHERE request.response_status IS NULL OR request.response_status < 200 OR request.response_status >= 300)::int AS requests_failed
       FROM youtube_request_logs request
       WHERE request.run_id IN (
         SELECT fetch_run_id FROM scheduled_update_channel_runs WHERE scheduled_run_id=r.id AND fetch_run_id IS NOT NULL
       )
     ) youtube ON TRUE
     LEFT JOIN LATERAL (
       SELECT channel.channel_title, channel.fetch_run_id
       FROM scheduled_update_channel_runs channel
       WHERE channel.scheduled_run_id=r.id AND channel.status='running'
       ORDER BY channel.started_at DESC NULLS LAST, channel.id DESC LIMIT 1
     ) active_channel ON TRUE
     LEFT JOIN LATERAL (
       SELECT request.stage, request.status, COALESCE(raw.raw_data #>> '{snippet,title}', request.video_id) AS video_title
       FROM video_analysis_requests request
       LEFT JOIN raw_videos raw ON raw.video_id=request.video_id
       WHERE (r.current_stage='fetching_channels' AND active_channel.fetch_run_id IS NOT NULL AND request.fetch_run_id=active_channel.fetch_run_id)
          OR (r.current_stage='generating_summary' AND r.summary_id IS NOT NULL AND request.daily_ranking_summary_id=r.summary_id AND request.started_at>=r.started_at)
       ORDER BY request.started_at DESC, request.id DESC LIMIT 1
     ) current_ai ON TRUE
     LEFT JOIN LATERAL (
       SELECT request.request_url
       FROM youtube_request_logs request
       WHERE active_channel.fetch_run_id IS NOT NULL AND request.run_id=active_channel.fetch_run_id
       ORDER BY request.requested_at DESC, request.id DESC LIMIT 1
     ) current_youtube ON TRUE
     GROUP BY r.id, ai.requests_total, ai.requests_succeeded, ai.requests_failed, ai.requests_running, ai.retry_count, youtube.requests_failed,
       active_channel.channel_title, active_channel.fetch_run_id, current_ai.stage, current_ai.status,
       current_ai.video_title, current_youtube.request_url
     ORDER BY r.started_at DESC LIMIT 50`,
  );

  return result.rows.map((run) => ({
    ...run,
    activity: describeScheduledRunActivity(run),
    errors: run.channels_failed + run.requests_failed + run.youtube_requests_failed,
  }));
}

function describeScheduledRunActivity(run: {
  status: string; current_stage: string; active_channel_title: string | null; current_ai_stage: string | null;
  current_video_title: string | null; current_ai_status: string | null; current_youtube_url: string | null;
}) {
  if (run.status === "pending") return "Starting the daily update";
  if (run.status === "failed") return "Daily update failed";
  if (run.status === "partial") return "Daily update finished with errors";
  if (run.status === "completed") return "Daily update completed";

  const target = run.current_video_title ? `: ${run.current_video_title}` : "";
  if (run.current_stage === "generating_summary") {
    if (run.current_ai_stage === "daily_summary_source") return `Reading a top-ranked video${target}`;
    if (run.current_ai_stage === "daily_summary_synthesis") return "Writing today's digest summary";
    return "Calculating today's video rankings";
  }

  if (run.current_stage === "fetching_channels") {
    if (run.current_ai_stage === "relevance") return `Checking software relevance${target}`;
    if (run.current_ai_stage === "analysis") return `Analyzing a video${target}`;
    if (run.active_channel_title && run.current_youtube_url?.includes("/playlistItems")) return `Fetching uploads from ${run.active_channel_title}`;
    if (run.active_channel_title && run.current_youtube_url?.includes("/videos")) return `Fetching video details from ${run.active_channel_title}`;
    if (run.active_channel_title) return `Processing channel ${run.active_channel_title}`;
    return "Preparing monitored channels";
  }

  if (run.current_ai_status === "running") return `Running ${run.current_ai_stage ?? "analysis"}`;
  return "Starting the daily update";
}

export async function getScheduledRunLogs(id: string) {
  const run = await db.query(
    "SELECT id::text, source, status, started_at, completed_at, workflow_run_id, error_message FROM scheduled_update_runs WHERE id=$1",
    [id],
  );
  if (!run.rows[0]) return null;
  const logs = await db.query(
    `SELECT y.id::text AS request_id, c.channel_title, NULL::text AS video_id, 'youtube'::text AS provider,
       y.requested_at AS created_at, y.response_status::text AS status, NULL::text AS model, y.response_status AS http_status,
       y.request_url AS detail, NULL::text AS prompt, NULL::text AS response_text, y.error_message, c.id::text AS channel_run_id
     FROM scheduled_update_channel_runs c JOIN youtube_request_logs y ON y.run_id=c.fetch_run_id WHERE c.scheduled_run_id=$1
     UNION ALL
     SELECT a.id::text, c.channel_title, a.video_id, 'gemini', a.started_at, a.status, a.model, a.http_status,
       a.stage, a.prompt, a.response_text, a.error_message, c.id::text
     FROM scheduled_update_channel_runs c JOIN video_analysis_requests a ON a.fetch_run_id=c.fetch_run_id WHERE c.scheduled_run_id=$1
     UNION ALL
     SELECT a.id::text, NULL::text, a.video_id, 'gemini', a.started_at, a.status, a.model, a.http_status,
       a.stage, a.prompt, a.response_text, a.error_message, NULL::text
     FROM scheduled_update_runs r JOIN video_analysis_requests a ON a.daily_ranking_summary_id=r.summary_id
     WHERE r.id=$1 AND a.started_at>=r.started_at AND (r.completed_at IS NULL OR a.started_at<=r.completed_at)
     UNION ALL
     SELECT c.id::text, c.channel_title, NULL::text, 'workflow', COALESCE(c.completed_at, c.started_at), c.status, NULL::text, NULL::integer,
       c.workflow_run_id, NULL::text, NULL::text, c.error_message, c.id::text
     FROM scheduled_update_channel_runs c WHERE c.scheduled_run_id=$1
     ORDER BY created_at`, [id],
  );
  return { run: run.rows[0], logs: logs.rows };
}
