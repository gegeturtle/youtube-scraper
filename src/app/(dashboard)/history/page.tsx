import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageHeading } from "@/component/page-heading";
import { HISTORY_DESCRIPTION } from "@/module/scheduled-update/constants";
import { listScheduledRuns } from "@/module/scheduled-update/repository";
import { HistoryView, type ScheduledRun } from "@/module/scheduled-update/history-view";
import { getSessionUserId } from "@/module/user/session";

async function HistoryContent() {
  if (!await getSessionUserId()) redirect("/login");
  const runs = await listScheduledRuns() as ScheduledRun[];
  return <HistoryView initialRuns={runs} />;
}

function HistoryLoading() {
  return (
    <>
      <PageHeading title="History" description={HISTORY_DESCRIPTION}
        action={<button type="button" className="outline-button" disabled>Mock schedule</button>} />
      <section className="page-content" aria-busy="true">
        <div className="empty-state" role="status">Loading scheduled runs…</div>
      </section>
    </>
  );
}

export default function HistoryPage() {
  return (
    <Suspense fallback={<HistoryLoading />}>
      <HistoryContent />
    </Suspense>
  );
}
