import "server-only";
import { db } from "@/lib/db";

export type DigestVideo = {
  id: string;
  title: string;
  channel: string;
  channelThumbnail: string | null;
  publishedAt: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  duration: string | null;
  summary: string;
  keyPoints: string[];
  products: string[];
  topicTags: string[];
};

type DigestVideoRow = {
  video_id: string;
  title: string | null;
  channel: string;
  channel_thumbnail: string | null;
  published_at: Date;
  thumbnail_url: string | null;
  duration: string | null;
  summary: string;
  key_points: string[];
  mentioned_products: string[];
  topic_tags: string[];
};

export async function getDigestVideos(limit = 100) {
  const result = await db.query<DigestVideoRow>(
    "SELECT v.video_id, v.raw_data #>> '{snippet,title}' AS title, c.title AS channel, " +
    "c.thumbnail_url AS channel_thumbnail, v.published_at, " +
    "COALESCE(v.raw_data #>> '{snippet,thumbnails,maxres,url}', v.raw_data #>> '{snippet,thumbnails,high,url}', " +
    "v.raw_data #>> '{snippet,thumbnails,medium,url}', v.raw_data #>> '{snippet,thumbnails,default,url}') AS thumbnail_url, " +
    "v.raw_data #>> '{contentDetails,duration}' AS duration, a.summary, a.key_points, a.mentioned_products, a.topic_tags " +
    "FROM video_analyses a JOIN raw_videos v ON v.video_id = a.video_id " +
    "JOIN followed_channels c ON c.youtube_channel_id = v.channel_id " +
    "WHERE a.status = 'completed' AND a.developer_relevant IS TRUE AND a.transcript_available IS TRUE " +
    "ORDER BY v.published_at DESC LIMIT $1",
    [limit],
  );
  return result.rows.map((row) => ({
    id: row.video_id,
    title: row.title ?? "Untitled video",
    channel: row.channel,
    channelThumbnail: row.channel_thumbnail,
    publishedAt: row.published_at.toISOString(),
    videoUrl: "https://www.youtube.com/watch?v=" + encodeURIComponent(row.video_id),
    thumbnailUrl: row.thumbnail_url,
    duration: row.duration,
    summary: row.summary,
    keyPoints: row.key_points,
    products: row.mentioned_products,
    topicTags: row.topic_tags,
  } satisfies DigestVideo));
}
