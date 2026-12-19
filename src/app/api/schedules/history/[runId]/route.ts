import { getSessionUserId } from "@/module/user/session";
import { getScheduledRunLogs } from "@/module/scheduled-update/repository";

export async function GET(_request: Request, context: RouteContext<"/api/schedules/history/[runId]">) {
  if (!await getSessionUserId()) return Response.json({ error: "Sign in required." }, { status: 401 });
  const { runId } = await context.params;
  const details = await getScheduledRunLogs(runId);
  return details ? Response.json(details, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "Run not found." }, { status: 404 });
}
