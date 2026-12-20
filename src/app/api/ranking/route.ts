import { getSessionUserId } from "@/module/user/session";
import { isSameOriginRequest } from "@/module/user/request-origin";
import { generateTodaySummary } from "@/module/ranking/generate-summary";
import { getActiveScheduledUpdate } from "@/module/scheduled-update/repository";
import { DAILY_UPDATE_BUSY_MESSAGE } from "@/module/scheduled-update/constants";

export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (await getActiveScheduledUpdate()) return Response.json({ error: DAILY_UPDATE_BUSY_MESSAGE }, { status: 409, headers: { "Cache-Control": "no-store" } });

  try {
    const result = await generateTodaySummary();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("already running")) return Response.json({ error: error.message }, { status: 409 });
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not create today's ranking." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
