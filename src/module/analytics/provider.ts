import "server-only";
import { db } from "@/lib/db";
import { analyticsSystemPrompt } from "./prompts";

type GeminiResponse = {
  modelVersion?: string;
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  promptFeedback?: { blockReason?: string };
};

type GeminiErrorResponse = {
  error?: {
    details?: Array<{ [key: string]: unknown }>;
  };
};

export class GeminiRateLimitError extends Error {
  constructor(message: string, public readonly retryAfterMs: number) {
    super(message);
    this.name = "GeminiRateLimitError";
  }
}

function retryDelayMs(responseBody: string, retryAfterHeader: string | null) {
  try {
    const payload = JSON.parse(responseBody) as GeminiErrorResponse;
    const retryInfo = payload.error?.details?.find((detail) => String(detail["@type"] ?? "").endsWith("RetryInfo"));
    const duration = retryInfo?.retryDelay;
    if (typeof duration === "string") {
      const match = duration.match(/^(\d+(?:\.\d+)?)s$/);
      if (match) return Math.ceil(Number(match[1]) * 1000);
    }
  } catch { /* Fall through to the Retry-After header or a safe default. */ }

  const headerSeconds = Number(retryAfterHeader);
  return Number.isFinite(headerSeconds) && headerSeconds > 0 ? Math.ceil(headerSeconds * 1000) : 60_000;
}

function responseText(payload: GeminiResponse | null) {
  return payload?.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .flatMap((part) => part.text ? [part.text] : [])
    .join("\n") ?? "";
}

export async function requestAnalysisModel(input: {
  videoId?: string | null;
  fetchRunId?: string | null;
  dailyRankingSummaryId?: string | null;
  stage: "relevance" | "analysis" | "daily_summary_source" | "daily_summary_synthesis";
  prompt: string;
  videoUrl?: string;
  timeoutMs: number;
}) {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const requestPayload = {
    systemInstruction: { parts: [{ text: analyticsSystemPrompt }] },
    contents: [{
      role: "user",
      parts: [
        { text: input.prompt },
        ...(input.videoUrl ? [{ fileData: { fileUri: input.videoUrl, mimeType: "video/*" } }] : []),
      ],
    }],
  };
  const requestLog = await db.query<{ id: string }>(
    "INSERT INTO video_analysis_requests (video_id, fetch_run_id, daily_ranking_summary_id, stage, model, prompt, status) VALUES ($1,$2,$3,$4,$5,$6,'running') RETURNING id",
    [input.videoId ?? null, input.fetchRunId ?? null, input.dailyRankingSummaryId ?? null, input.stage, model, JSON.stringify(requestPayload)],
  );
  const requestId = requestLog.rows[0].id;
  let responseStatus: number | null = null;
  let responseBodyForLog: string | null = null;

  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Add your Gemini API key to .env.");
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(requestPayload),
      cache: "no-store",
      signal: AbortSignal.timeout(Math.max(1, Math.min(120_000, input.timeoutMs))),
    });
    responseStatus = response.status;
    const responseBody = await response.text();
    responseBodyForLog = responseBody.slice(0, 50000);
    let payload: GeminiResponse | null = null;
    try { payload = JSON.parse(responseBody) as GeminiResponse; } catch { /* Preserve malformed provider output in the request log. */ }
    if (!response.ok) {
      const providerMessage = responseBody.slice(0, 1200);
      const delayMs = response.status === 429 ? retryDelayMs(responseBody, response.headers.get("retry-after")) : null;
      const message = response.status === 429
        ? "Gemini quota/rate limit exceeded (429) on " + model + "; retry after " + Math.ceil(delayMs! / 1000) + " seconds. Provider response: " + providerMessage
        : "Gemini request failed (" + response.status + ") on " + model + ": " + providerMessage;
      await db.query(
        "UPDATE video_analysis_requests SET status='failed', http_status=$2, response_text=$3, error_message=$4, completed_at=NOW() WHERE id=$1",
        [requestId, response.status, responseBody.slice(0, 50000), message],
      );
      if (delayMs !== null) throw new GeminiRateLimitError(message, delayMs);
      throw new Error(message);
    }

    const text = responseText(payload);
    if (!text.trim()) throw new Error(payload?.promptFeedback?.blockReason || "Gemini returned no text content.");
    await db.query(
      "UPDATE video_analysis_requests SET status='succeeded', model=$4, http_status=$2, response_text=$3, completed_at=NOW() WHERE id=$1",
      [requestId, response.status, responseBody.slice(0, 50000), payload?.modelVersion || model],
    );
    return { requestId, text, model: payload?.modelVersion || model };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gemini request failed.";
    await db.query(
      `UPDATE video_analysis_requests SET status='failed', http_status=COALESCE($3, http_status),
       response_text=COALESCE($4, response_text), error_message=$2, completed_at=NOW()
       WHERE id=$1 AND status='running'`,
      [requestId, message.slice(0, 2000), responseStatus, responseBodyForLog],
    );
    throw error;
  }
}

export async function markRequestInvalid(requestId: string, message: string) {
  await db.query(
    "UPDATE video_analysis_requests SET status='failed', error_message=$2, completed_at=NOW() WHERE id=$1",
    [requestId, message.slice(0, 2000)],
  );
}

export function parseModelJson(text: string) {
  const fence = String.fromCharCode(96).repeat(3);
  const trimmed = text.trim().replace(new RegExp("^" + fence + "(?:json)?\\s*", "i"), "").replace(new RegExp("\\s*" + fence + "$"), "");
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("Gemini response was not valid JSON.");
    try { return JSON.parse(trimmed.slice(start, end + 1)) as unknown; }
    catch { throw new Error("Gemini response was not valid JSON."); }
  }
}
