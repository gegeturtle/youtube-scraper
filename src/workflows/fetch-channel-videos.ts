import { sleep } from "workflow";
import { fetchAndStoreUploadPage, setFetchRunStatus } from "@/module/youtube/video-fetch";
import { analyzeRelevantVideo, checkVideoRelevance } from "@/module/analytics/steps";
import type { VideoPromptContext } from "@/module/analytics/prompts";

export async function fetchChannelVideos(runId: string, channelId: string, uploadsPlaylistId: string, startedAt: string) {
  "use workflow";
  await setFetchRunStatus(runId, "running");
  const cutoff = new Date(new Date(startedAt).getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  let pageToken: string | undefined;
  const videos: { videoId: string; context: VideoPromptContext }[] = [];
  try {
    for (;;) {
      const page = await fetchAndStoreUploadPage(runId, channelId, uploadsPlaylistId, pageToken, cutoff);
      videos.push(...page.videos.map(({ videoId, ...context }) => ({ videoId, context })));
      if (page.done) break;
      pageToken = page.nextPageToken;
    }
    for (let index = 0; index < videos.length; index++) {
      const video = videos[index];
      const gate = await checkVideoRelevance(runId, video.videoId, video.context);
      if (gate === "failed") throw new Error("Video analysis stopped after a model request failed. Check the analysis request log before retrying.");
      if (gate === "eligible") {
        await sleep("5s");
        await analyzeRelevantVideo(runId, video.videoId, video.context);
      }
      if (index < videos.length - 1) await sleep("5s");
    }
    await setFetchRunStatus(runId, "completed");
  } catch (error) {
    await setFetchRunStatus(runId, "failed", error instanceof Error ? error.message : "Video fetch failed.");
    throw error;
  }
}
