import { handleSchedule } from "@vercel/schedules";
import { startScheduledUpdate } from "@/module/scheduled-update/start-run";

export const maxDuration = 60;
export const POST = handleSchedule(async (metadata) => {
  await startScheduledUpdate("scheduled", metadata.executionId, metadata.scheduledAt);
});
