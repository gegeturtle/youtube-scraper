import { createTodayRanking } from "@/module/analytics/repository";
import { getSessionUserId } from "@/module/user/session";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Sign in required." }, { status: 401 });

  try {
    const result = await createTodayRanking();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not create today's ranking." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
