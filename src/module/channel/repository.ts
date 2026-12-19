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
