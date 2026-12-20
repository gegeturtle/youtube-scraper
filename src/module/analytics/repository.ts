import "server-only";
import { db } from "@/lib/db";
import { DEFAULT_RANKING_CONFIG, rankVideos, type RankingExecutionMetadata, type VideoScoreBreakdown } from "@/module/ranking/ranking";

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

export type RankedDigestVideo = DigestVideo & { rankPosition: number; ranking: VideoScoreBreakdown };
export type DigestCollectionVideo = DigestVideo & { rankPosition: number | null; ranking: VideoScoreBreakdown | null };

export type DailyRankingSummary = {
  id: string;
  rankingDate: string;
  referenceTimestamp: string;
  metadata: RankingExecutionMetadata;
  content: string | null;
  videos: RankedDigestVideo[];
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

const digestVideoSource = "FROM video_analyses a JOIN raw_videos v ON v.video_id = a.video_id " +
  "JOIN followed_channels c ON c.youtube_channel_id = v.channel_id ";
const digestVideoFilter = "WHERE a.status = 'completed' AND a.developer_relevant IS TRUE AND a.transcript_available IS TRUE";

export async function countDigestVideos() {
  const { rows } = await db.query<{ total: number }>(
    "SELECT COUNT(*)::int AS total " + digestVideoSource + digestVideoFilter,
  );
  return rows[0].total;
}

async function loadDigestVideos(recentWindow?: { referenceTimestamp: Date; days: number }) {
  const cutoffClause = recentWindow
    ? " AND v.published_at >= $1::timestamptz - ($2::double precision * INTERVAL '1 day')"
    : "";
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
    digestVideoSource +
    "LEFT JOIN LATERAL (SELECT array_agg(t.name ORDER BY popularity.video_count DESC, t.normalized_name) AS names " +
    "FROM video_topic_tags vt JOIN topic_tags t ON t.id = vt.tag_id " +
    "LEFT JOIN tag_popularity popularity ON popularity.tag_id = t.id WHERE vt.video_id = v.video_id) tags ON TRUE " +
    digestVideoFilter + cutoffClause,
    recentWindow ? [recentWindow.referenceTimestamp, recentWindow.days] : [],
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

function jakartaDate(timestamp: Date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(timestamp);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

async function getDailyRankingById(id: string): Promise<DailyRankingSummary | null> {
  const summaryResult = await db.query<{
    id: string;
    ranking_date: string;
    reference_timestamp: Date;
    metadata: RankingExecutionMetadata;
    content: string | null;
  }>(
    "SELECT id::text, ranking_date::text, reference_timestamp, metadata, content FROM daily_ranking_summaries WHERE id=$1",
    [id],
  );
  const summary = summaryResult.rows[0];
  if (!summary) return null;
  const entryResult = await db.query<{
    video_snapshot: DigestVideo;
    score_breakdown: VideoScoreBreakdown;
    rank_position: number;
  }>(
    "SELECT video_snapshot, score_breakdown, rank_position FROM daily_ranking_entries WHERE summary_id=$1 ORDER BY rank_position",
    [id],
  );
  return {
    id: summary.id,
    rankingDate: summary.ranking_date,
    referenceTimestamp: summary.reference_timestamp.toISOString(),
    metadata: summary.metadata,
    content: summary.content,
    videos: entryResult.rows.map((entry) => ({
      ...entry.video_snapshot,
      rankPosition: entry.rank_position,
      ranking: entry.score_breakdown,
    })),
  };
}

export async function saveDailyRankingSummaryContent(summaryId: string, content: string | null) {
  await db.query("UPDATE daily_ranking_summaries SET content=$2 WHERE id=$1", [summaryId, content]);
}

export async function getLatestDailyRanking() {
  const result = await db.query<{ id: string }>(
    "SELECT id::text FROM daily_ranking_summaries ORDER BY ranking_date DESC LIMIT 1",
  );
  const id = result.rows[0]?.id;
  return id ? getDailyRankingById(id) : null;
}

export async function getDigestCollection(): Promise<{
  videos: DigestCollectionVideo[];
  dailyRanking: DailyRankingSummary | null;
  rankingIsForToday: boolean;
}> {
  const [dailyRanking, currentVideos] = await Promise.all([
    getLatestDailyRanking(),
    loadDigestVideos(),
  ]);
  const videosById = new Map<string, DigestCollectionVideo>();
  for (const video of dailyRanking?.videos ?? []) videosById.set(video.id, video);
  for (const video of currentVideos) {
    if (!videosById.has(video.id)) videosById.set(video.id, { ...video, rankPosition: null, ranking: null });
  }
  const videos = [...videosById.values()].sort((a, b) => {
    if (a.rankPosition !== null && b.rankPosition !== null) return a.rankPosition - b.rankPosition;
    if (a.rankPosition !== null) return -1;
    if (b.rankPosition !== null) return 1;
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id);
  });
  return {
    videos,
    dailyRanking,
    rankingIsForToday: dailyRanking?.rankingDate === jakartaDate(new Date()),
  };
}

export async function createTodayRanking(): Promise<{ created: boolean; summary: DailyRankingSummary }> {
  const referenceTimestamp = new Date();
  const rankingDate = jakartaDate(referenceTimestamp);
  const client = await db.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`daily-ranking:${rankingDate}`]);
    const existing = await client.query<{ id: string }>(
      "SELECT id::text FROM daily_ranking_summaries WHERE ranking_date=$1::date",
      [rankingDate],
    );
    const created = !existing.rows[0];

    const sourceVideos = await loadDigestVideos({ referenceTimestamp, days: DEFAULT_RANKING_CONFIG.recencyWindowDays });
    const ranking = rankVideos(sourceVideos, DEFAULT_RANKING_CONFIG, referenceTimestamp);
    const summaryId = existing.rows[0]?.id ?? (await client.query<{ id: string }>(
      "INSERT INTO daily_ranking_summaries (ranking_date, reference_timestamp, metadata) VALUES ($1::date,$2,$3::jsonb) RETURNING id::text",
      [rankingDate, referenceTimestamp, JSON.stringify(ranking.metadata)],
    )).rows[0].id;
    if (!created) {
      await client.query(
        "UPDATE daily_ranking_summaries SET reference_timestamp=$2, metadata=$3::jsonb WHERE id=$1",
        [summaryId, referenceTimestamp, JSON.stringify(ranking.metadata)],
      );
      await client.query("DELETE FROM daily_ranking_entries WHERE summary_id=$1", [summaryId]);
    }
    const entries = ranking.results.map(({ video, score }, index) => ({
      video_id: video.id,
      rank_position: index + 1,
      final_score: score.finalScore,
      score_breakdown: score,
      video_snapshot: video,
    }));
    if (entries.length) {
      await client.query(
        `INSERT INTO daily_ranking_entries (summary_id, video_id, rank_position, final_score, score_breakdown, video_snapshot)
         SELECT $1, entry.video_id, entry.rank_position, entry.final_score, entry.score_breakdown, entry.video_snapshot
         FROM jsonb_to_recordset($2::jsonb) AS entry(
           video_id text, rank_position integer, final_score double precision,
           score_breakdown jsonb, video_snapshot jsonb
         )`,
        [summaryId, JSON.stringify(entries)],
      );
    }
    await client.query("COMMIT");
    transactionOpen = false;
    const summary = await getDailyRankingById(summaryId);
    if (!summary) throw new Error("The daily ranking summary could not be loaded.");
    return { created, summary };
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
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
