import { ChannelManager } from "./channel-manager";
import { getSessionUserId } from "@/module/user/session";
import { getChannelFetchState, listFollowedChannels } from "./repository";

export async function ChannelList() {
  const userId = await getSessionUserId();
  const channels = userId ? await listFollowedChannels() : [];
  const fetchStates = await getChannelFetchState();
  return <ChannelManager channels={channels} fetchStates={fetchStates} showButton={false} />;
}
