import { getSessionUserId } from "@/module/user/session";
import { getActiveScheduledUpdate } from "@/module/scheduled-update/repository";

export async function GET() {
  if (!await getSessionUserId()) return Response.json({ error: "Sign in required." }, { status: 401 });
  const run = await getActiveScheduledUpdate();
  return Response.json({ isRunning: Boolean(run), run }, { headers: { "Cache-Control": "no-store" } });
}
