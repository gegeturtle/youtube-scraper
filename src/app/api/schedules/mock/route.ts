import { getSessionUserId } from "@/module/user/session";
import { isSameOriginRequest } from "@/module/user/request-origin";
import { startScheduledUpdate } from "@/module/scheduled-update/start-run";
import { getActiveScheduledUpdate } from "@/module/scheduled-update/repository";
import { DAILY_UPDATE_BUSY_MESSAGE } from "@/module/scheduled-update/constants";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
  if (!await getSessionUserId()) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (await getActiveScheduledUpdate()) return Response.json({ error: DAILY_UPDATE_BUSY_MESSAGE }, { status: 409 });
  try {
    const result = await startScheduledUpdate("mock", null, new Date());
    return Response.json(result, { status: result.duplicate ? 200 : 202 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not start mock schedule." }, { status: 500 });
  }
}
