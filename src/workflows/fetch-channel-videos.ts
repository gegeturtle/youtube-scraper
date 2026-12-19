import { fetchAndStoreUploadPage, setFetchRunStatus } from "@/module/youtube/video-fetch";

export async function fetchChannelVideos(runId: string, channelId: string, uploadsPlaylistId: string, startedAt: string) {
  "use workflow";
  await setFetchRunStatus(runId, "running");
  const cutoff = new Date(new Date(startedAt).getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  let pageToken: string | undefined;
  try {
    for (;;) {
      const page = await fetchAndStoreUploadPage(runId, channelId, uploadsPlaylistId, pageToken, cutoff);
      if (page.done) break;
      pageToken = page.nextPageToken;
    }
    await setFetchRunStatus(runId, "completed");
  } catch (error) {
    await setFetchRunStatus(runId, "failed", error instanceof Error ? error.message : "Video fetch failed.");
    throw error;
  }
}
