import { sleep } from "workflow";
import { fetchAndStoreUploadPage, setFetchRunStatus } from "@/module/youtube/video-fetch";
import { analyzeRelevantVideo, checkVideoRelevance, markVideoAnalysisFailed } from "@/module/analytics/steps";
import type { VideoPromptContext } from "@/module/analytics/prompts";

export async function fetchChannelVideos(runId: string, channelId: string, uploadsPlaylistId: string, startedAt: string) {
  "use workflow";
  const maxQuotaRetries = 2;
  const maxStageDurationMs = 10 * 60 * 1000;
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
      const relevanceDeadline = Date.now() + maxStageDurationMs;
      let gate = await checkVideoRelevance(runId, video.videoId, video.context, relevanceDeadline - Date.now());
      let relevanceRetries = 0;
      while (gate.status === "rate_limited") {
        const remainingMs = relevanceDeadline - Date.now();
        if (relevanceRetries >= maxQuotaRetries || remainingMs <= 0 || gate.retryAfterMs >= remainingMs) {
          await markVideoAnalysisFailed(video.videoId, "relevance", gate.message);
          gate = { status: "failed" };
          break;
        }
        await sleep(`${Math.ceil(gate.retryAfterMs / 1000)}s`);
        relevanceRetries++;
        const retryTimeoutMs = relevanceDeadline - Date.now();
        if (retryTimeoutMs <= 0) {
          await markVideoAnalysisFailed(video.videoId, "relevance", gate.message);
          gate = { status: "failed" };
          break;
        }
        gate = await checkVideoRelevance(runId, video.videoId, video.context, retryTimeoutMs);
      }
      if (gate.status === "eligible" && Date.now() < relevanceDeadline) {
        await sleep("5s");
        const analysisDeadline = Date.now() + maxStageDurationMs;
        let analysis = await analyzeRelevantVideo(runId, video.videoId, video.context, analysisDeadline - Date.now());
        let analysisRetries = 0;
        while (analysis.retryAfterMs !== undefined) {
          const remainingMs = analysisDeadline - Date.now();
          if (analysisRetries >= maxQuotaRetries || remainingMs <= 0 || analysis.retryAfterMs >= remainingMs) {
            await markVideoAnalysisFailed(video.videoId, "analysis", analysis.message ?? "Gemini rate limit retry limit reached.");
            break;
          }
          await sleep(`${Math.ceil(analysis.retryAfterMs / 1000)}s`);
          analysisRetries++;
          const retryTimeoutMs = analysisDeadline - Date.now();
          if (retryTimeoutMs <= 0) {
            await markVideoAnalysisFailed(video.videoId, "analysis", analysis.message ?? "Gemini analysis time limit reached.");
            break;
          }
          analysis = await analyzeRelevantVideo(runId, video.videoId, video.context, retryTimeoutMs);
        }
      } else if (gate.status === "eligible") {
        await markVideoAnalysisFailed(video.videoId, "relevance", "The 10-minute relevance check time limit was reached.");
      }
      if (index < videos.length - 1) await sleep("5s");
    }
    await setFetchRunStatus(runId, "completed");
  } catch (error) {
    await setFetchRunStatus(runId, "failed", error instanceof Error ? error.message : "Video fetch failed.");
    throw error;
  }
}
