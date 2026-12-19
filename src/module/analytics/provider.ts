import "server-only";
import { db } from "@/lib/db";
import { analyticsSystemPrompt } from "./prompts";

type GeminiResponse = {
  model?: string;
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
};

function responseText(payload: GeminiResponse | null) {
  if (payload?.output_text?.trim()) return payload.output_text;
  return payload?.steps
    ?.filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .filter((part) => part.type === "text" && part.text)
    .map((part) => part.text)
    .join("\n") ?? "";
}

export async function requestAnalysisModel(input: {
  videoId: string;
  fetchRunId: string;
  stage: "relevance" | "analysis";
  prompt: string;
  videoUrl: string;
}) {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const requestLog = await db.query<{ id: string }>(
    "INSERT INTO video_analysis_requests (video_id, fetch_run_id, stage, model, prompt, status) VALUES ($1,$2,$3,$4,$5,'running') RETURNING id",
    [input.videoId, input.fetchRunId, input.stage, model, input.prompt],
  );
  const requestId = requestLog.rows[0].id;

  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Add your Gemini API key to .env.");
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify({
        model,
        input: [
          { type: "text", text: analyticsSystemPrompt + "\n\n" + input.prompt },
          { type: "video", uri: input.videoUrl },
        ],
        // Google Search grounding is unavailable on the Gemini API free tier for Gemini 3 models.
        // The typed YouTube video input supplies the target content directly.
        tools: [{ type: "url_context" }],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
    const responseBody = await response.text();
    let payload: GeminiResponse | null = null;
    try { payload = JSON.parse(responseBody) as GeminiResponse; } catch { /* Keep malformed output in the request log. */ }
    if (!response.ok) {
      const providerMessage = responseBody.slice(0, 1200);
      const message = response.status === 429
        ? "Gemini quota/rate limit exceeded (429). Check the AI Studio Rate limits page for this API key's project and selected model. Provider response: " + providerMessage
        : "Gemini request failed (" + response.status + "): " + providerMessage;
      await db.query(
        "UPDATE video_analysis_requests SET status='failed', http_status=$2, response_text=$3, error_message=$4, completed_at=NOW() WHERE id=$1",
        [requestId, response.status, responseBody.slice(0, 50000), message],
      );
      throw new Error(message);
    }
    const text = responseText(payload);
    if (!text.trim()) throw new Error("Gemini returned no text content.");
    await db.query(
      "UPDATE video_analysis_requests SET status='succeeded', model=$4, http_status=$2, response_text=$3, completed_at=NOW() WHERE id=$1",
      [requestId, response.status, responseBody.slice(0, 50000), payload?.model || model],
    );
    return { requestId, text, model: payload?.model || model };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gemini request failed.";
    await db.query(
      "UPDATE video_analysis_requests SET status='failed', error_message=$2, completed_at=NOW() WHERE id=$1 AND status='running'",
      [requestId, message.slice(0, 2000)],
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
