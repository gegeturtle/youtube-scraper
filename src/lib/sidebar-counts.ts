import "server-only";
import { db } from "@/lib/db";
import { countDigestVideos } from "@/module/analytics/repository";

export async function getSidebarCounts() {
  const [digest, { rows }] = await Promise.all([
    countDigestVideos(),
    db.query<{ channels: number; history: number }>(`
      SELECT (SELECT COUNT(*)::int FROM followed_channels) AS channels,
             (SELECT COUNT(*)::int FROM scheduled_update_runs) AS history
    `),
  ]);
  return { digest, ...rows[0] };
}
