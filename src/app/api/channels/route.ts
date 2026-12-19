import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/module/user/session";
import { addFollowedChannel, getChannelFetchState, listFollowedChannels } from "@/module/channel/repository";
import { channelUrlSchema } from "@/module/youtube/schema";
import { fetchChannelProfile } from "@/module/youtube/provider";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  return NextResponse.json({ channels: await listFollowedChannels(), fetchStates: await getChannelFetchState() });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const bodySchema = z.object({ url: channelUrlSchema });
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Enter a valid YouTube channel URL." }, { status: 400 });
  try {
    const channel = await fetchChannelProfile(body.data.url);
    const saved = await addFollowedChannel(channel);
    return NextResponse.json({ channel: saved }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not add channel." }, { status: 422 });
  }
}

export async function DELETE(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = z.object({ channelId: z.string().min(1).max(64) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid channel." }, { status: 400 });
  await import("@/module/channel/repository").then(({ removeFollowedChannel }) => removeFollowedChannel(body.data.channelId));
  return new Response(null, { status: 204 });
}
