import "server-only";
import { createSessionClient, db } from "@/lib/db";
import { createTodayRanking, saveDailyRankingSummaryContent } from "@/module/analytics/repository";
import { generateDailySummaryContent } from "@/module/ranking/summary-generation";

export async function generateTodaySummary(scheduledRunId?: string) {
  const client = createSessionClient();
  let locked = false;
  try {
    await client.connect();
    const result = await client.query<{ locked: boolean }>("SELECT pg_try_advisory_lock(hashtext($1)) AS locked", ["daily-summary-generation"]);
    if (!result.rows[0]?.locked) throw new Error("A daily summary refresh is already running.");
    locked = true;
    const ranking = await createTodayRanking();
    if (scheduledRunId) {
      await db.query("UPDATE scheduled_update_runs SET summary_id=$2 WHERE id=$1", [scheduledRunId, ranking.summary.id]);
    }
    const content = await generateDailySummaryContent(ranking.summary);
    await saveDailyRankingSummaryContent(ranking.summary.id, content);
    return { ...ranking, summary: { ...ranking.summary, content } };
  } finally {
    if (locked) {
      try { await client.query("SELECT pg_advisory_unlock(hashtext($1))", ["daily-summary-generation"]); } catch { /* Closing the session releases the advisory lock. */ }
    }
    await client.end();
  }
}
