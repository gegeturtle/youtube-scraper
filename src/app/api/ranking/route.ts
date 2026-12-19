import type { PoolClient } from "pg";
import { createTodayRanking, saveDailyRankingSummaryContent } from "@/module/analytics/repository";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/module/user/session";
import { generateDailySummaryContent } from "@/module/ranking/summary-generation";

export const maxDuration = 300;

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ error: "Sign in required." }, { status: 401 });

  let lockClient: PoolClient | undefined;
  let lockAcquired = false;
  try {
    const client = await db.connect();
    lockClient = client;
    const lockResult = await client.query<{ locked: boolean }>("SELECT pg_try_advisory_lock(hashtext($1)) AS locked", ["daily-summary-generation"]);
    if (!lockResult.rows[0]?.locked) {
      client.release();
      lockClient = undefined;
      return Response.json({ error: "A daily summary refresh is already running." }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    lockAcquired = true;
    const result = await createTodayRanking();
    const content = await generateDailySummaryContent(result.summary);
    await saveDailyRankingSummaryContent(result.summary.id, content);
    return Response.json({ ...result, summary: { ...result.summary, content } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not create today's ranking." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    if (lockClient) {
      const client = lockClient;
      if (lockAcquired) {
        try { await client.query("SELECT pg_advisory_unlock(hashtext($1))", ["daily-summary-generation"]); } catch { /* The connection release drops session locks. */ }
      }
      client.release();
    }
  }
}
