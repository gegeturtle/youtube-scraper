import "server-only";
import { db } from "@/lib/db";
import { analyticsSystemPrompt } from "./prompts";

type GeminiResponse = {
  model?: string;
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
};

const defaultModels = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"];

function configuredModels() {
  const models = process.env.GEMINI_MODELS?.split(",").map((model) => model.trim()).filter(Boolean);
  return models?.length ? models : defaultModels;
}

async function reserveRequestId() {
  const result = await db.query<{ id: string }>(
    "SELECT nextval(pg_get_serial_sequence('video_analysis_requests', 'id'))::text AS id",
  );
  return result.rows[0].id;
}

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
  const models = configuredModels();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const firstRequestId = await reserveRequestId();
  const firstModelIndex = Number((BigInt(firstRequestId) - BigInt(1)) % BigInt(models.length));
  let lastQuotaError: Error | undefined;

  for (let attempt = 0; attempt < models.length; attempt++) {
    const requestId = attempt === 0 ? firstRequestId : await reserveRequestId();
    const model = models[(firstModelIndex + attempt) % models.length];
    await db.query(
      "INSERT INTO video_analysis_requests (id, video_id, fetch_run_id, stage, model, prompt, status) VALUES ($1,$2,$3,$4,$5,$6,'running')",
      [requestId, input.videoId, input.fetchRunId, input.stage, model, input.prompt],
    );

    if (!apiKey) {
      const message = "GEMINI_API_KEY is missing. Add your Gemini API key to .env.";
      await db.query(
        "UPDATE video_analysis_requests SET status='failed', error_message=$2, completed_at=NOW() WHERE id=$1",
        [requestId, message],
      );
      throw new Error(message);
    }

    let response: Response;
    let responseBody: string;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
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
          // The typed YouTube video input supplies the target content directly.
          tools: [{ type: "url_context" }],
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(120_000),
      });
      responseBody = await response.text();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gemini request failed.";
      await db.query(
        "UPDATE video_analysis_requests SET status='failed', error_message=$2, completed_at=NOW() WHERE id=$1",
        [requestId, message.slice(0, 2000)],
      );
      throw error;
    }

    let payload: GeminiResponse | null = null;
    try { payload = JSON.parse(responseBody) as GeminiResponse; } catch { /* Preserve malformed provider output in the request log. */ }
    if (!response.ok) {
      const providerMessage = responseBody.slice(0, 1200);
      const message = response.status === 429
        ? "Gemini quota/rate limit exceeded (429) on " + model + (attempt < models.length - 1 ? ". Trying the next configured model. Provider response: " : ". No configured models remain. Provider response: ") + providerMessage
        : "Gemini request failed (" + response.status + ") on " + model + ": " + providerMessage;
      await db.query(
        "UPDATE video_analysis_requests SET status='failed', http_status=$2, response_text=$3, error_message=$4, completed_at=NOW() WHERE id=$1",
        [requestId, response.status, responseBody.slice(0, 50000), message],
      );
      if (response.status === 429) {
        lastQuotaError = new Error(message);
        continue;
      }
      throw new Error(message);
    }

    const text = responseText(payload);
    if (!text.trim()) {
      const message = "Gemini returned no text content for " + model + ".";
      await db.query(
        "UPDATE video_analysis_requests SET status='failed', http_status=$2, response_text=$3, error_message=$4, completed_at=NOW() WHERE id=$1",
        [requestId, response.status, responseBody.slice(0, 50000), message],
      );
      throw new Error(message);
    }

    await db.query(
      "UPDATE video_analysis_requests SET status='succeeded', model=$4, http_status=$2, response_text=$3, completed_at=NOW() WHERE id=$1",
      [requestId, response.status, responseBody.slice(0, 50000), payload?.model || model],
    );
    return { requestId, text, model: payload?.model || model };
  }

  throw lastQuotaError || new Error("All configured Gemini models exceeded their quota.");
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
