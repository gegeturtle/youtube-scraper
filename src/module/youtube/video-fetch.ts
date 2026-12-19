import "server-only";
import { db } from "@/lib/db";
import { z } from "zod";

const playlistResponse = z.object({
  nextPageToken: z.string().optional(),
  items: z.array(z.object({
    contentDetails: z.object({ videoPublishedAt: z.string().optional() }).passthrough(),
    snippet: z.object({ publishedAt: z.string(), resourceId: z.object({ videoId: z.string() }) }).passthrough(),
  }).passthrough()),
});
const videosResponse = z.object({ items: z.array(z.object({
  id: z.string(),
  snippet: z.object({ publishedAt: z.string(), title: z.string(), channelTitle: z.string(), description: z.string().default(""), tags: z.array(z.string()).optional() }).passthrough(),
  statistics: z.object({
    viewCount: z.string().regex(/^\d+$/).optional(),
    likeCount: z.string().regex(/^\d+$/).optional(),
    commentCount: z.string().regex(/^\d+$/).optional(),
  }).passthrough().optional(),
}).passthrough()) });

function redactKey(url: URL) {
  const safe = new URL(url);
  safe.searchParams.delete("key");
  return safe.toString();
}

async function requestYouTube(runId: string, url: URL, apiKey: string) {
  url.searchParams.set("key", apiKey);
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  } catch (error) {
    await db.query("INSERT INTO youtube_request_logs (run_id, request_url, error_message) VALUES ($1,$2,$3)", [runId, redactKey(url), error instanceof Error ? error.message : "Network request failed"]);
    throw error;
  }
  const body = await response.text();
  await db.query("INSERT INTO youtube_request_logs (run_id, request_url, response_status, error_message) VALUES ($1,$2,$3,$4)", [runId, redactKey(url), response.status, response.ok ? null : body.slice(0, 1000)]);
  if (!response.ok) throw new Error(response.status === 403 ? "YouTube API quota or API key error." : `YouTube API request failed (${response.status}).`);
  return JSON.parse(body) as unknown;
}

export async function fetchAndStoreUploadPage(runId: string, channelId: string, uploadsPlaylistId: string, pageToken: string | undefined, cutoff: string) {
  "use step";
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) throw new Error("YouTube API is not configured. Set YOUTUBE_API_KEY.");
  const playlistUrl = new URL("https://youtube.googleapis.com/youtube/v3/playlistItems");
  playlistUrl.searchParams.set("part", "snippet,contentDetails");
  playlistUrl.searchParams.set("playlistId", uploadsPlaylistId);
  playlistUrl.searchParams.set("maxResults", "50");
  if (pageToken) playlistUrl.searchParams.set("pageToken", pageToken);
  const page = playlistResponse.parse(await requestYouTube(runId, playlistUrl, apiKey));
  let stored = 0;
  let reachedCutoff = false;
  const recentItems = page.items.filter((item) => {
    const publishedAt = new Date(item.contentDetails.videoPublishedAt ?? item.snippet.publishedAt);
    if (publishedAt < new Date(cutoff)) { reachedCutoff = true; return false; }
    return true;
  });
  const ids = recentItems.map((item) => item.snippet.resourceId.videoId);
  let videosForAnalysis: { videoId: string; title: string; channel: string; description: string; videoUrl: string }[] = [];
  if (ids.length) {
    const videosUrl = new URL("https://youtube.googleapis.com/youtube/v3/videos");
    videosUrl.searchParams.set("part", "snippet,contentDetails,statistics,status,topicDetails,recordingDetails");
    videosUrl.searchParams.set("id", ids.join(","));
    const videos = videosResponse.parse(await requestYouTube(runId, videosUrl, apiKey));
    videosForAnalysis = videos.items.map((video) => ({
      videoId: video.id,
      title: video.snippet.title,
      channel: video.snippet.channelTitle,
      description: video.snippet.description,
      videoUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`,
    }));
    for (const video of videos.items) {
      const publishedAt = new Date(video.snippet.publishedAt);
      await db.query(
        `INSERT INTO raw_videos (video_id, channel_id, published_at, raw_data, view_count, like_count, comment_count)
         VALUES ($1,$2,$3,$4::jsonb,$5::bigint,$6::bigint,$7::bigint)
         ON CONFLICT (video_id) DO UPDATE SET channel_id = EXCLUDED.channel_id, published_at = EXCLUDED.published_at,
           raw_data = EXCLUDED.raw_data, view_count = EXCLUDED.view_count, like_count = EXCLUDED.like_count,
           comment_count = EXCLUDED.comment_count, last_seen_at = NOW()`,
        [video.id, channelId, publishedAt, JSON.stringify(video), video.statistics?.viewCount ?? null, video.statistics?.likeCount ?? null, video.statistics?.commentCount ?? null],
      );
      stored += 1;
    }

    const videoTagRows = videos.items.flatMap((video) =>
      (video.snippet.tags ?? []).filter((tag) => tag.trim()).map((tag) => ({ videoId: video.id, tag })),
    );
    await db.query("DELETE FROM video_topic_tags WHERE video_id = ANY($1::varchar[])", [videos.items.map((video) => video.id)]);
    if (videoTagRows.length) {
      const tagNames = videoTagRows.map(({ tag }) => tag);
      await db.query(
        `INSERT INTO topic_tags (name, normalized_name)
         SELECT name, normalized_name
         FROM (
           SELECT DISTINCT ON (normalized_name) btrim(tag_name) AS name,
             regexp_replace(lower(btrim(tag_name)), '[[:space:]]+', ' ', 'g') AS normalized_name
           FROM unnest($1::text[]) AS source(tag_name)
           WHERE btrim(tag_name) <> ''
           ORDER BY normalized_name, name
         ) unique_tags
         ON CONFLICT (normalized_name) DO NOTHING`,
        [tagNames],
      );
      await db.query(
        `INSERT INTO video_topic_tags (video_id, tag_id)
         SELECT DISTINCT source.video_id, tag.id
         FROM unnest($1::varchar[], $2::text[]) AS source(video_id, tag_name)
         JOIN topic_tags tag ON tag.normalized_name = regexp_replace(lower(btrim(source.tag_name)), '[[:space:]]+', ' ', 'g')
         ON CONFLICT (video_id, tag_id) DO NOTHING`,
        [videoTagRows.map(({ videoId }) => videoId), tagNames],
      );
    }
  }
  if (stored > 0) await db.query("UPDATE channel_fetch_runs SET videos_stored = videos_stored + $2 WHERE id = $1", [runId, stored]);
  return { nextPageToken: reachedCutoff ? undefined : page.nextPageToken, done: reachedCutoff || !page.nextPageToken, videos: videosForAnalysis };
}

export async function setFetchRunStatus(runId: string, status: "running" | "completed" | "failed", errorMessage?: string) {
  "use step";
  await db.query(
    "UPDATE channel_fetch_runs SET status = $2::varchar, completed_at = CASE WHEN $2::varchar IN ('completed'::varchar,'failed'::varchar) THEN NOW() ELSE completed_at END, error_message = $3 WHERE id = $1",
    [runId, status, errorMessage ?? null],
  );
}
