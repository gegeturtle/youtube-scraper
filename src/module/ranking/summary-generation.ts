import "server-only";
import type { DailyRankingSummary } from "@/module/analytics/repository";
import { GeminiRateLimitError, requestAnalysisModel } from "@/module/analytics/provider";
import { buildDailySummaryPrompt, buildVideoSummarySourcePrompt } from "./summary-prompt";

async function requestSummaryModel(input: Parameters<typeof requestAnalysisModel>[0], deadline: number, retryStaggerMs = 0) {
  let retries = 0;
  for (;;) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) throw new Error("Daily summary generation exceeded its time limit.");
    try {
      return await requestAnalysisModel({ ...input, timeoutMs: Math.min(input.timeoutMs, remainingMs) });
    } catch (error) {
      if (!(error instanceof GeminiRateLimitError) || retries >= 2) throw error;
      const waitMs = error.retryAfterMs + retryStaggerMs;
      if (waitMs >= deadline - Date.now()) throw error;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      retries++;
    }
  }
}

export async function generateDailySummaryContent(summary: DailyRankingSummary) {
  const topVideos = [...summary.videos].sort((a, b) => a.rankPosition - b.rankPosition).slice(0, 3);
  if (!topVideos.length) return null;
  const deadline = Date.now() + 270_000;

  const sourceNotes = await Promise.all(topVideos.map(async (video, index) => {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, index * 5_000));
    const result = await requestSummaryModel({
      videoId: video.id,
      dailyRankingSummaryId: summary.id,
      stage: "daily_summary_source",
      prompt: buildVideoSummarySourcePrompt(video.videoUrl),
      videoUrl: video.videoUrl,
      timeoutMs: 120_000,
    }, deadline, index * 5_000);
    const note = result.text.trim();
    if (!note) throw new Error(`Gemini returned no source summary for video ${video.id}.`);
    return note.slice(0, 3000);
  }));

  const result = await requestSummaryModel({
    dailyRankingSummaryId: summary.id,
    stage: "daily_summary_synthesis",
    prompt: buildDailySummaryPrompt(sourceNotes),
    timeoutMs: 120_000,
  }, deadline);
  const content = result.text.trim().replace(/\s*\n+\s*/g, " ");
  if (!content) throw new Error("Gemini returned an empty daily summary.");
  return content;
}
