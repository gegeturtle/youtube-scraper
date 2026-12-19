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
  const result = await db.query(
    `SELECT r.id::text, r.source, r.scheduled_at, r.status, r.current_stage, r.started_at, r.completed_at,
            r.summary_id::text, r.error_message, r.workflow_run_id,
            COALESCE(json_agg(json_build_object('id', c.id, 'channelId', c.channel_id, 'channelTitle', c.channel_title,
              'fetchRunId', c.fetch_run_id::text, 'workflowRunId', c.workflow_run_id, 'status', c.status,
              'startedAt', c.started_at, 'completedAt', c.completed_at, 'errorMessage', c.error_message)
              ORDER BY c.id) FILTER (WHERE c.id IS NOT NULL), '[]'::json) AS channels
     FROM scheduled_update_runs r LEFT JOIN scheduled_update_channel_runs c ON c.scheduled_run_id=r.id
     GROUP BY r.id ORDER BY r.started_at DESC LIMIT 50`,
  );
  return result.rows;
}

export async function getScheduledRunLogs(id: string) {
  const run = await db.query("SELECT id::text, source, status FROM scheduled_update_runs WHERE id=$1", [id]);
  if (!run.rows[0]) return null;
  const logs = await db.query(
    `SELECT y.id::text AS request_id, c.channel_title, NULL::text AS video_id, 'youtube'::text AS provider,
       y.requested_at AS created_at, y.response_status::text AS status, NULL::text AS model, y.response_status AS http_status,
       y.request_url AS detail, NULL::text AS prompt, NULL::text AS response_text, y.error_message
     FROM scheduled_update_channel_runs c JOIN youtube_request_logs y ON y.run_id=c.fetch_run_id WHERE c.scheduled_run_id=$1
     UNION ALL
     SELECT a.id::text, c.channel_title, a.video_id, 'gemini', a.started_at, a.status, a.model, a.http_status,
       a.stage, a.prompt, a.response_text, a.error_message
     FROM scheduled_update_channel_runs c JOIN video_analysis_requests a ON a.fetch_run_id=c.fetch_run_id WHERE c.scheduled_run_id=$1
     UNION ALL
     SELECT a.id::text, NULL::text, a.video_id, 'gemini', a.started_at, a.status, a.model, a.http_status,
       a.stage, a.prompt, a.response_text, a.error_message
     FROM video_analysis_requests a
     WHERE a.daily_ranking_summary_id=(SELECT summary_id FROM scheduled_update_runs WHERE id=$1)
     UNION ALL
     SELECT c.id::text, c.channel_title, NULL::text, 'workflow', COALESCE(c.completed_at, c.started_at), c.status, NULL::text, NULL::integer,
       c.workflow_run_id, NULL::text, NULL::text, c.error_message
     FROM scheduled_update_channel_runs c WHERE c.scheduled_run_id=$1 AND (c.error_message IS NOT NULL OR c.status IN ('failed','skipped'))
     UNION ALL
     SELECT r.id::text, NULL::text, NULL::text, 'workflow', COALESCE(r.completed_at, r.started_at), r.status, NULL::text, NULL::integer,
       r.workflow_run_id, NULL::text, NULL::text, r.error_message
     FROM scheduled_update_runs r WHERE r.id=$1 AND r.error_message IS NOT NULL
     ORDER BY created_at`, [id],
  );
  return { run: run.rows[0], logs: logs.rows };
}
