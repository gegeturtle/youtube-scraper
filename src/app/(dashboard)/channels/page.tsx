import { Suspense } from "react";
import { PageHeading } from "@/component/page-heading";
import { ChannelManager } from "@/module/channel/channel-manager";
import { ChannelList } from "@/module/channel/channel-list";

export default function ChannelsPage() {
  return <><PageHeading title="Channels" description="The sources powering your developer digest." action={<ChannelManager channels={[]} showList={false} />} /><section className="page-content"><Suspense fallback={<div className="channel-grid" aria-label="Loading channels"><div className="channel-card channel-skeleton" /><div className="channel-card channel-skeleton" /></div>}><ChannelList /></Suspense></section></>;
}
