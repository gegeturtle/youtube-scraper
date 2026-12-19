import { db } from "@/lib/db";
import { updateFetchRunWorkflowId } from "@/module/channel/repository";

export async function beginScheduledRun(id: string) {
  "use step";
  await db.query("UPDATE scheduled_update_runs SET status='running', current_stage='starting' WHERE id=$1", [id]);
}
export async function setScheduledStage(id: string, stage: string) {
  "use step";
  await db.query("UPDATE scheduled_update_runs SET current_stage=$2 WHERE id=$1", [id, stage]);
}
export async function getMonitoredChannels() {
  "use step";
  const result = await db.query<{ youtube_channel_id: string; title: string; uploads_playlist_id: string | null }>(
    "SELECT youtube_channel_id, title, uploads_playlist_id FROM followed_channels WHERE is_monitoring=TRUE ORDER BY added_at, youtube_channel_id",
  );
  return result.rows.map((row) => ({ id: row.youtube_channel_id, title: row.title, uploadsPlaylistId: row.uploads_playlist_id }));
}
export async function insertScheduledChannel(parentId: string, channelId: string, title: string) {
  "use step";
  const result = await db.query<{ id: number }>(
    "INSERT INTO scheduled_update_channel_runs (scheduled_run_id, channel_id, channel_title, status) VALUES ($1,$2,$3,'pending') RETURNING id",
    [parentId, channelId, title],
  );
  return result.rows[0].id;
}
export async function getActiveFetchForChannel(channelId: string) {
  "use step";
  const result = await db.query<{ id: string }>("SELECT id::text FROM channel_fetch_runs WHERE channel_id=$1 AND status IN ('pending','running') LIMIT 1", [channelId]);
  return result.rows[0] ?? null;
}
export async function createScheduledChannelFetch(channelId: string) {
  "use step";
  const { createFetchRun } = await import("@/module/channel/repository");
  return createFetchRun(channelId);
}
export async function failScheduledChannelFetch(runId: string, message: string) {
  "use step";
  const { failFetchRun } = await import("@/module/channel/repository");
  await failFetchRun(runId, message);
}
export async function setScheduledChannelState(id: number, status: string, error: string | null = null, fetchRunId: string | null = null, workflowRunId: string | null = null) {
  "use step";
  if (status === "running" && fetchRunId && workflowRunId) await updateFetchRunWorkflowId(fetchRunId, workflowRunId);
  await db.query(
    `UPDATE scheduled_update_channel_runs SET status=$2::varchar, error_message=$3,
      fetch_run_id=COALESCE($4::uuid, fetch_run_id), workflow_run_id=COALESCE($5, workflow_run_id),
      started_at=CASE WHEN $2::varchar='running'::varchar THEN COALESCE(started_at,NOW()) ELSE started_at END,
      completed_at=CASE WHEN $2::varchar IN ('completed'::varchar,'failed'::varchar,'skipped'::varchar) THEN NOW() ELSE completed_at END WHERE id=$1`,
    [id, status, error, fetchRunId, workflowRunId],
  );
}
export async function finishScheduledRun(id: string, status: string, summaryId: string | null, error: string | null) {
  "use step";
  await db.query("UPDATE scheduled_update_runs SET status=$2, summary_id=COALESCE($3, summary_id), error_message=$4, current_stage='completed', completed_at=NOW() WHERE id=$1", [id, status, summaryId, error]);
}
