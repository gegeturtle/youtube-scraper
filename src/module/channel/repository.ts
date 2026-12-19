import "server-only";
import { db } from "@/lib/db";
import { followedChannelSchema, type FollowedChannel } from "@/module/youtube/schema";
import type { YouTubeChannel } from "@/module/youtube/schema";

function mapRow(row: Record<string, unknown>): FollowedChannel {
  return followedChannelSchema.parse({
    id: row.id, youtubeChannelId: row.youtube_channel_id, title: row.title,
    description: row.description, customUrl: row.custom_url, thumbnailUrl: row.thumbnail_url,
    subscriberCount: row.subscriber_count, videoCount: row.video_count,
    uploadsPlaylistId: row.uploads_playlist_id, addedAt: row.added_at,
  });
}

export async function listFollowedChannels() {
  const result = await db.query("SELECT * FROM followed_channels ORDER BY added_at DESC");
  return result.rows.map(mapRow);
}

export async function addFollowedChannel(channel: YouTubeChannel) {
  const result = await db.query(
    `INSERT INTO followed_channels (youtube_channel_id, title, description, custom_url, thumbnail_url, subscriber_count, video_count, uploads_playlist_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (youtube_channel_id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, custom_url = EXCLUDED.custom_url, thumbnail_url = EXCLUDED.thumbnail_url, subscriber_count = EXCLUDED.subscriber_count, video_count = EXCLUDED.video_count, uploads_playlist_id = EXCLUDED.uploads_playlist_id
     RETURNING *`,
    [channel.id, channel.snippet.title, channel.snippet.description, channel.snippet.customUrl ?? null, channel.snippet.thumbnails?.high?.url ?? channel.snippet.thumbnails?.medium?.url ?? channel.snippet.thumbnails?.default?.url ?? null, channel.statistics?.subscriberCount ?? null, channel.statistics?.videoCount ?? null, channel.contentDetails?.relatedPlaylists?.uploads ?? null],
  );
  return mapRow(result.rows[0]);
}

export async function removeFollowedChannel(channelId: string) {
  const result = await db.query("DELETE FROM followed_channels WHERE youtube_channel_id = $1", [channelId]);
  return (result.rowCount ?? 0) > 0;
}

export async function getChannelFetchState() {
  const result = await db.query<{ channel_id: string; status: string; started_at: Date; completed_at: Date | null; videos_stored: number; error_message: string | null }>(
    `SELECT DISTINCT ON (channel_id) channel_id, status, started_at, completed_at, videos_stored, error_message
     FROM channel_fetch_runs ORDER BY channel_id, started_at DESC`,
  );
  return Object.fromEntries(result.rows.map((row) => [row.channel_id, {
    status: row.status, startedAt: row.started_at.toISOString(), completedAt: row.completed_at?.toISOString() ?? null,
    videosStored: row.videos_stored, errorMessage: row.error_message,
  }]));
}

export async function createFetchRun(channelId: string) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [channelId]);
    const existing = await client.query<{ id: string; status: string; started_at: Date }>(
      "SELECT id, status, started_at FROM channel_fetch_runs WHERE channel_id = $1 AND status IN ('pending','running') ORDER BY started_at DESC LIMIT 1",
      [channelId],
    );
    if (existing.rows[0]) { await client.query("COMMIT"); return { ...existing.rows[0], duplicate: true }; }
    const inserted = await client.query<{ id: string; started_at: Date }>(
      "INSERT INTO channel_fetch_runs (channel_id, status, window_start) VALUES ($1,'pending',NOW() - INTERVAL '30 days') RETURNING id, started_at",
      [channelId],
    );
    await client.query("COMMIT");
    return { ...inserted.rows[0], status: "pending", duplicate: false };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function getChannelForFetch(channelId: string) {
  const result = await db.query<{ youtube_channel_id: string; uploads_playlist_id: string | null }>(
    "SELECT youtube_channel_id, uploads_playlist_id FROM followed_channels WHERE youtube_channel_id = $1", [channelId],
  );
  return result.rows[0] ?? null;
}

export async function updateFetchRunWorkflowId(runId: string, workflowRunId: string) {
  await db.query("UPDATE channel_fetch_runs SET workflow_run_id = $2 WHERE id = $1", [runId, workflowRunId]);
}

export async function failFetchRun(runId: string, message: string) {
  await db.query("UPDATE channel_fetch_runs SET status='failed', completed_at=NOW(), error_message=$2 WHERE id=$1 AND status='pending'", [runId, message]);
}
