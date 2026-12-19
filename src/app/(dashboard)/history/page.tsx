import { listScheduledRuns } from "@/module/scheduled-update/repository";
import { HistoryView, type ScheduledRun } from "@/module/scheduled-update/history-view";

export default async function HistoryPage() {
  const runs = await listScheduledRuns() as ScheduledRun[];
  return <HistoryView initialRuns={runs} />;
}
