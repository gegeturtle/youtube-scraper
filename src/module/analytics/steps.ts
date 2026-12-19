import "server-only";
import { db } from "@/lib/db";
import { buildAnalysisPrompt, buildRelevancePrompt, type VideoPromptContext } from "./prompts";
import { GeminiRateLimitError, markRequestInvalid, parseModelJson, requestAnalysisModel } from "./provider";
import { relevanceResultSchema, videoAnalysisResultSchema, type RelevanceResult, type VideoAnalysisResult } from "./schema";

type GateStatus = "eligible" | "excluded" | "unavailable" | "completed" | "failed";
export type GateOutcome = { status: GateStatus; retryAfterMs?: never; message?: never }
  | { status: "rate_limited"; retryAfterMs: number; message: string };

export async function checkVideoRelevance(fetchRunId: string, videoId: string, video: VideoPromptContext, timeoutMs: number): Promise<GateOutcome> {
  "use step";
  const existing = await db.query<{ status: string; developer_relevant: boolean | null }>(
    "SELECT status, developer_relevant FROM video_analyses WHERE video_id=$1",
    [videoId],
  );
  const current = existing.rows[0];
  if (current?.status === "completed" || current?.status === "excluded" || current?.status === "unavailable") {
    return { status: current.status === "completed" ? "completed" : current.status };
  }
  if ((current?.status === "eligible" || current?.developer_relevant === true) && current?.status !== "checking") return { status: "eligible" };

  await db.query(
    "INSERT INTO video_analyses (video_id, status, failure_stage, error_message) VALUES ($1,'checking',NULL,NULL) " +
      "ON CONFLICT (video_id) DO UPDATE SET status='checking', failure_stage=NULL, error_message=NULL, updated_at=NOW()",
    [videoId],
  );
  const prompt = buildRelevancePrompt(video);
  let requestId: string | undefined;
  try {
    const inference = await requestAnalysisModel({ videoId, fetchRunId, stage: "relevance", prompt, videoUrl: video.videoUrl, timeoutMs });
    requestId = inference.requestId;
    let parsed: RelevanceResult;
    try { parsed = relevanceResultSchema.parse(parseModelJson(inference.text)); }
    catch (error) {
      const message = error instanceof Error ? error.message : "The relevance response did not match its schema.";
      await markRequestInvalid(inference.requestId, message);
      throw new Error(message);
    }
    const status = !parsed.videoAccessible || !parsed.transcriptAvailable
      ? "unavailable"
      : parsed.developerRelevant ? "eligible" : "excluded";
    await db.query(
      "UPDATE video_analyses SET status=$2, developer_relevant=$3, transcript_available=$4, gate_reason=$5, " +
        "transcript_evidence=$6::jsonb, model=$7, failure_stage=NULL, error_message=NULL, checked_at=NOW(), updated_at=NOW() WHERE video_id=$1",
      [videoId, status, parsed.developerRelevant, parsed.transcriptAvailable, parsed.reason, JSON.stringify(parsed.transcriptEvidence), inference.model],
    );
    return { status };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Relevance check failed.";
    if (error instanceof GeminiRateLimitError) {
      return { status: "rate_limited", retryAfterMs: error.retryAfterMs, message };
    }
    await db.query(
      "UPDATE video_analyses SET status='failed', failure_stage='relevance', error_message=$2, updated_at=NOW() WHERE video_id=$1",
      [videoId, message.slice(0, 2000)],
    );
    if (requestId) await markRequestInvalid(requestId, message);
    return { status: "failed" };
  }
}

export async function analyzeRelevantVideo(fetchRunId: string, videoId: string, video: VideoPromptContext, timeoutMs: number): Promise<{ retryAfterMs?: number; message?: string }> {
  "use step";
  const existing = await db.query<{ status: string; developer_relevant: boolean | null }>(
    "SELECT status, developer_relevant FROM video_analyses WHERE video_id=$1",
    [videoId],
  );
  const current = existing.rows[0];
  if (current?.status === "completed" || current?.developer_relevant !== true) return {};

  await db.query(
    "UPDATE video_analyses SET status='analyzing', failure_stage=NULL, error_message=NULL, updated_at=NOW() WHERE video_id=$1",
    [videoId],
  );
  const prompt = buildAnalysisPrompt(video);
  let requestId: string | undefined;
  try {
    const inference = await requestAnalysisModel({ videoId, fetchRunId, stage: "analysis", prompt, videoUrl: video.videoUrl, timeoutMs });
    requestId = inference.requestId;
    let parsed: VideoAnalysisResult;
    try { parsed = videoAnalysisResultSchema.parse(parseModelJson(inference.text)); }
    catch (error) {
      const message = error instanceof Error ? error.message : "The analysis response did not match its schema.";
      await markRequestInvalid(inference.requestId, message);
      throw new Error(message);
    }
    await db.query(
      "UPDATE video_analyses SET status='completed', summary=$2, key_points=$3::jsonb, mentioned_products=$4::jsonb, " +
        "topic_tags=$5::jsonb, model=$6, failure_stage=NULL, error_message=NULL, analyzed_at=NOW(), updated_at=NOW() " +
        "WHERE video_id=$1 AND developer_relevant IS TRUE",
      [videoId, parsed.summary, JSON.stringify(parsed.keyPoints), JSON.stringify(parsed.mentionedProducts), JSON.stringify(parsed.topicTags), inference.model],
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Video analysis failed.";
    if (error instanceof GeminiRateLimitError) {
      return { retryAfterMs: error.retryAfterMs, message };
    }
    await db.query(
      "UPDATE video_analyses SET status='failed', failure_stage='analysis', error_message=$2, updated_at=NOW() WHERE video_id=$1",
      [videoId, message.slice(0, 2000)],
    );
    if (requestId) await markRequestInvalid(requestId, message);
    return {};
  }
  return {};
}

export async function markVideoAnalysisFailed(videoId: string, stage: "relevance" | "analysis", message: string) {
  "use step";
  await db.query(
    "UPDATE video_analyses SET status='failed', failure_stage=$2, error_message=$3, updated_at=NOW() WHERE video_id=$1",
    [videoId, stage, message.slice(0, 2000)],
  );
}
