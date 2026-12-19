import { generateTodaySummary } from "@/module/ranking/generate-summary";

export async function generateSummaryForScheduledRun(runId: string) {
  "use step";
  const result = await generateTodaySummary(runId);
  return result.summary.id;
}
