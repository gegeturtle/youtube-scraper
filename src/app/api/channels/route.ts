import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/module/user/session";
import { isSameOriginRequest } from "@/module/user/request-origin";
import { addFollowedChannel, getChannelFetchState, listFollowedChannels, setChannelMonitoring } from "@/module/channel/repository";
import { channelUrlSchema } from "@/module/youtube/schema";
import { fetchChannelProfile } from "@/module/youtube/provider";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  return NextResponse.json({ channels: await listFollowedChannels(), fetchStates: await getChannelFetchState() });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const bodySchema = z.object({ url: channelUrlSchema });
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Enter a valid YouTube channel URL." }, { status: 400 });
  try {
    const channel = await fetchChannelProfile(body.data.url);
    const saved = await addFollowedChannel(channel);
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23514") {
      return NextResponse.json({ error: "The 10-channel active monitoring limit has been reached. Pause another channel first." }, { status: 409 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not add channel." }, { status: 422 });
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = z.object({ channelId: z.string().min(1).max(64) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid channel." }, { status: 400 });
  await import("@/module/channel/repository").then(({ removeFollowedChannel }) => removeFollowedChannel(body.data.channelId));
  return new Response(null, { status: 204 });
}

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = z.object({ channelId: z.string().min(1).max(64), isMonitoring: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid monitoring status." }, { status: 400 });
  const result = await setChannelMonitoring(body.data.channelId, body.data.isMonitoring);
  if (result.limitReached) return NextResponse.json({ error: "Only 10 channels can be actively monitored. Pause another channel first." }, { status: 409 });
  const channel = result.channel;
  if (!channel) return NextResponse.json({ error: "Channel not found." }, { status: 404 });
  return NextResponse.json({ channel });
}
