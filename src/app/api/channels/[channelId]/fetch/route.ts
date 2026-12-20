import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/module/user/session";
import { isSameOriginRequest } from "@/module/user/request-origin";
import { createFetchRun, failFetchRun, getChannelForFetch, updateFetchRunWorkflowId } from "@/module/channel/repository";
import { startFetchWorkflow } from "@/module/channel/start-fetch-workflow";
import { getActiveScheduledUpdate } from "@/module/scheduled-update/repository";
import { DAILY_UPDATE_BUSY_MESSAGE } from "@/module/scheduled-update/constants";

export async function GET(_request: Request, context: RouteContext<"/api/channels/[channelId]/fetch">) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { channelId } = await context.params;
  const result = await db.query(
    `SELECT status, started_at, completed_at, videos_stored, error_message FROM channel_fetch_runs
     WHERE channel_id = $1 ORDER BY started_at DESC LIMIT 1`, [channelId],
  );
  return NextResponse.json({ run: result.rows[0] ?? null });
}

export async function POST(request: Request, context: RouteContext<"/api/channels/[channelId]/fetch">) {
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (await getActiveScheduledUpdate()) return NextResponse.json({ error: DAILY_UPDATE_BUSY_MESSAGE }, { status: 409 });
  const { channelId } = await context.params;
  const channel = await getChannelForFetch(channelId);
  if (!channel) return NextResponse.json({ error: "Channel not found." }, { status: 404 });
  if (!channel.uploads_playlist_id) return NextResponse.json({ error: "This channel has no uploads playlist." }, { status: 422 });

  const created = await createFetchRun(channelId);
  if (created.duplicate) return NextResponse.json({ runId: created.id, status: created.status }, { status: 200 });
  try {
    const run = await startFetchWorkflow(created.id, channelId, channel.uploads_playlist_id, created.started_at.toISOString());
    await updateFetchRunWorkflowId(created.id, run.runId);
    return NextResponse.json({ runId: created.id, workflowRunId: run.runId, status: "pending" }, { status: 202 });
  } catch (error) {
    await failFetchRun(created.id, error instanceof Error ? error.message : "Could not start workflow.");
    console.error("Failed to start channel video workflow", error);
    return NextResponse.json({ error: "Could not start the video fetch workflow." }, { status: 500 });
  }
}
