import { start } from "workflow/api";
import { fetchChannelVideos } from "@/workflows/fetch-channel-videos";

export async function startFetchWorkflow(runId: string, channelId: string, uploadsPlaylistId: string, startedAt: string) {
  return start(fetchChannelVideos, [runId, channelId, uploadsPlaylistId, startedAt]);
}
