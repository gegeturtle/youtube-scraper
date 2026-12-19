import { PageHeading } from "@/component/page-heading";
import { ChannelManager } from "@/module/channel/channel-manager";
import { getSessionUserId } from "@/module/user/session";
import { listFollowedChannels } from "@/module/channel/repository";

export default async function ChannelsPage() {
  const userId = await getSessionUserId();
  const channels = userId ? await listFollowedChannels(userId) : [];
  return <><PageHeading title="Channels" description="The sources powering your developer digest." action={<ChannelManager channels={channels} showList={false} />} /><section className="page-content"><ChannelManager channels={channels} showButton={false} /></section></>;
}
