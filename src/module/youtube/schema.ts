import { z } from "zod";

export const youtubeChannelSchema = z.object({
  id: z.string().min(1),
  snippet: z.object({
    title: z.string(),
    description: z.string().default(""),
    customUrl: z.string().optional(),
    publishedAt: z.string().optional(),
    thumbnails: z.object({
      default: z.object({ url: z.string().url() }).optional(),
      medium: z.object({ url: z.string().url() }).optional(),
      high: z.object({ url: z.string().url() }).optional(),
    }).optional(),
  }),
  statistics: z.object({ subscriberCount: z.string().optional(), videoCount: z.string().optional(), viewCount: z.string().optional() }).optional(),
  contentDetails: z.object({ relatedPlaylists: z.object({ uploads: z.string().optional() }).optional() }).optional(),
});

export const channelUrlSchema = z.string().trim().url().max(2048);
export type YouTubeChannel = z.infer<typeof youtubeChannelSchema>;

export const followedChannelSchema = z.object({
  id: z.coerce.number().int().positive(),
  youtubeChannelId: z.string(),
  title: z.string(),
  description: z.string(),
  customUrl: z.string().nullable(),
  thumbnailUrl: z.string().nullable(),
  subscriberCount: z.string().nullable(),
  videoCount: z.string().nullable(),
  storedVideoCount: z.coerce.number().int().nonnegative().default(0),
  uploadsPlaylistId: z.string().nullable(),
  isMonitoring: z.boolean(),
  addedAt: z.date(),
});
export type FollowedChannel = z.infer<typeof followedChannelSchema>;
