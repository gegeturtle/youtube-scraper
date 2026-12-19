import "server-only";
import { z } from "zod";
import { channelUrlSchema, youtubeChannelSchema, type YouTubeChannel } from "./schema";

const responseSchema = z.object({ items: z.array(youtubeChannelSchema) });
const API_ROOT = "https://youtube.googleapis.com/youtube/v3";

function parseChannelUrl(input: string) {
  const parsed = channelUrlSchema.safeParse(input);
  if (!parsed.success) throw new Error("Enter a valid YouTube channel URL.");
  const url = new URL(parsed.data);
  if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname.toLowerCase())) throw new Error("Use a youtube.com channel URL.");
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length === 1 && parts[0].startsWith("@") && parts[0].length > 1) return { filter: "forHandle", value: parts[0] };
  if (parts.length === 2 && parts[0] === "channel" && /^UC[\w-]{22}$/.test(parts[1])) return { filter: "id", value: parts[1] };
  throw new Error("Use a YouTube @handle URL or a /channel/UC… URL.");
}

export async function fetchChannelProfile(channelUrl: string): Promise<YouTubeChannel> {
  const source = parseChannelUrl(channelUrl);
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) throw new Error("YouTube API is not configured. Set YOUTUBE_API_KEY on the server.");
  const url = new URL(`${API_ROOT}/channels`);
  url.searchParams.set("part", "snippet,statistics,contentDetails");
  url.searchParams.set(source.filter, source.value);
  url.searchParams.set("key", apiKey);
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!response.ok) {
    if (response.status === 403) throw new Error("YouTube API rejected the request. Check the API key and quota.");
    throw new Error("YouTube couldn’t load that channel right now.");
  }
  const channel = responseSchema.parse(await response.json()).items[0];
  if (!channel) throw new Error("No YouTube channel was found for that URL.");
  return channel;
}
