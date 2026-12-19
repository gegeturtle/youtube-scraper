import { getSessionUserId } from "@/module/user/session";
import { listScheduledRuns } from "@/module/scheduled-update/repository";

export async function GET() {
  if (!await getSessionUserId()) return Response.json({ error: "Sign in required." }, { status: 401 });
  return Response.json({ runs: await listScheduledRuns() }, { headers: { "Cache-Control": "no-store" } });
}
