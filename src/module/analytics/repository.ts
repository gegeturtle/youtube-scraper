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
  viewCount: string | null;
  likeCount: string | null;
  commentCount: string | null;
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
  view_count: string | null;
  like_count: string | null;
  comment_count: string | null;
  summary: string;
  key_points: string[];
  mentioned_products: string[];
  topic_tags: string[];
};

export async function getDigestVideos(limit = 100) {
  const result = await db.query<DigestVideoRow>(
    "WITH tag_popularity AS (SELECT tag_id, COUNT(*) AS video_count FROM video_topic_tags GROUP BY tag_id) " +
    "SELECT v.video_id, v.raw_data #>> '{snippet,title}' AS title, c.title AS channel, " +
    "c.thumbnail_url AS channel_thumbnail, v.published_at, " +
    "COALESCE(v.raw_data #>> '{snippet,thumbnails,maxres,url}', v.raw_data #>> '{snippet,thumbnails,high,url}', " +
    "v.raw_data #>> '{snippet,thumbnails,medium,url}', v.raw_data #>> '{snippet,thumbnails,default,url}') AS thumbnail_url, " +
    "v.raw_data #>> '{contentDetails,duration}' AS duration, v.view_count::text AS view_count, " +
    "v.like_count::text AS like_count, v.comment_count::text AS comment_count, " +
    "a.summary, a.key_points, a.mentioned_products, " +
    "COALESCE(tags.names, ARRAY[]::text[]) AS topic_tags " +
    "FROM video_analyses a JOIN raw_videos v ON v.video_id = a.video_id " +
    "JOIN followed_channels c ON c.youtube_channel_id = v.channel_id " +
    "LEFT JOIN LATERAL (SELECT array_agg(t.name ORDER BY popularity.video_count DESC, t.normalized_name) AS names " +
    "FROM video_topic_tags vt JOIN topic_tags t ON t.id = vt.tag_id " +
    "LEFT JOIN tag_popularity popularity ON popularity.tag_id = t.id WHERE vt.video_id = v.video_id) tags ON TRUE " +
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
    viewCount: row.view_count,
    likeCount: row.like_count,
    commentCount: row.comment_count,
    summary: row.summary,
    keyPoints: row.key_points,
    products: row.mentioned_products,
    topicTags: row.topic_tags,
  } satisfies DigestVideo));
}

export type TopicTagStats = { id: string; name: string; videoCount: number };

export async function getTopicTagStats(): Promise<TopicTagStats[]> {
  const result = await db.query<{ id: string; name: string; video_count: number }>(
    `SELECT tag.id::text, tag.name, COUNT(mapping.video_id)::int AS video_count
     FROM topic_tags tag
     LEFT JOIN video_topic_tags mapping ON mapping.tag_id = tag.id
     GROUP BY tag.id, tag.name, tag.normalized_name
     ORDER BY video_count DESC, tag.normalized_name ASC`,
  );
  return result.rows.map((row) => ({ id: row.id, name: row.name, videoCount: row.video_count }));
}
