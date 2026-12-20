import { getSidebarCounts } from "@/lib/sidebar-counts";
import { getSessionUserId } from "@/module/user/session";

export async function GET() {
  if (!await getSessionUserId()) return Response.json({ error: "Sign in required." }, { status: 401 });
  return Response.json(await getSidebarCounts(), { headers: { "Cache-Control": "no-store" } });
}
