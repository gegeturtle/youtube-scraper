import { getTopicTagStats } from "@/module/analytics/repository";
import { getSessionUserId } from "@/module/user/session";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Sign in required." }, { status: 401 });
  return Response.json({ tags: await getTopicTagStats() });
}
