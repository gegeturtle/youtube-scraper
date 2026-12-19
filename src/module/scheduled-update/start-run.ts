import "server-only";
import { start } from "workflow/api";
import { createScheduledRun, setScheduledRunWorkflowId, type ScheduledRunSource } from "@/module/scheduled-update/repository";
import { scheduledUpdate } from "@/workflows/scheduled-update";

export async function startScheduledUpdate(source: ScheduledRunSource, executionId: string | null, scheduledAt: Date | null) {
  const created = await createScheduledRun(source, executionId, scheduledAt);
  if (created.duplicate) return { ...created, workflowRunId: null };
  try {
    const workflow = await start(scheduledUpdate, [created.id]);
    await setScheduledRunWorkflowId(created.id, workflow.runId);
    return { ...created, workflowRunId: workflow.runId };
  } catch (error) {
    const { db } = await import("@/lib/db");
    await db.query("UPDATE scheduled_update_runs SET status='failed', current_stage='completed', completed_at=NOW(), error_message=$2 WHERE id=$1", [created.id, error instanceof Error ? error.message : "Could not start scheduled workflow."]);
    throw error;
  }
}
