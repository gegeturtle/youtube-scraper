import { sleep } from "workflow";
import { startFetchWorkflow } from "@/module/channel/start-fetch-workflow";
import {
  beginScheduledRun, createScheduledChannelFetch, failScheduledChannelFetch, finishScheduledRun, getActiveFetchForChannel, getMonitoredChannels,
  insertScheduledChannel, setScheduledChannelState, setScheduledStage,
} from "@/module/scheduled-update/steps";
import { generateSummaryForScheduledRun } from "@/module/scheduled-update/summary-step";

export async function scheduledUpdate(runId: string) {
  "use workflow";
  let failures = 0;
  let summaryId: string | null = null;
  try {
    await beginScheduledRun(runId);
    await setScheduledStage(runId, "fetching_channels");
    const channels = await getMonitoredChannels();
    for (const channel of channels) {
      const childId = await insertScheduledChannel(runId, channel.id, channel.title);
      let fetchRunId: string | null = null;
      try {
        await setScheduledChannelState(childId, "running");
        let active = await getActiveFetchForChannel(channel.id);
        while (active) {
          await sleep("15s");
          active = await getActiveFetchForChannel(channel.id);
        }
        if (!channel.uploadsPlaylistId) throw new Error("Channel has no uploads playlist.");
        const created = await createScheduledChannelFetch(channel.id);
        if (created.duplicate) throw new Error("Another fetch started for this channel; the scheduled fetch was skipped.");
        fetchRunId = created.id;
        const child = await startFetchWorkflow(created.id, channel.id, channel.uploadsPlaylistId, created.started_at.toISOString());
        await setScheduledChannelState(childId, "running", null, created.id, child.runId);
        await child.returnValue;
        await setScheduledChannelState(childId, "completed", null, created.id, child.runId);
      } catch (error) {
        failures++;
        const message = error instanceof Error ? error.message : "Channel update failed.";
        if (fetchRunId) await failScheduledChannelFetch(fetchRunId, message);
        await setScheduledChannelState(childId, "failed", message, fetchRunId);
      }
    }
    await setScheduledStage(runId, "generating_summary");
    summaryId = await generateSummaryForScheduledRun(runId);
    await finishScheduledRun(runId, failures ? "partial" : "completed", summaryId, failures ? `${failures} channel update(s) failed.` : null);
  } catch (error) {
    await finishScheduledRun(runId, "failed", summaryId, error instanceof Error ? error.message : "Scheduled update failed.");
    throw error;
  }
}
