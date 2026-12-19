import { ChannelManager } from "./channel-manager";
import { getSessionUserId } from "@/module/user/session";
import { listFollowedChannels } from "./repository";

export async function ChannelList() {
  const userId = await getSessionUserId();
  const channels = userId ? await listFollowedChannels() : [];
  return <ChannelManager channels={channels} showButton={false} />;
}
