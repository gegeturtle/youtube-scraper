import { PageHeading } from "@/component/page-heading";
import { videos } from "@/module/digest/video-data";
import { AppHeader } from "@/component/app-header";

export default function ChannelsPage() {
  const channels = ["The Prime Time", "Theo - t3.gg", "Fireship", "Lee Robinson", "The DevOps Guy", "Latent Space"];
  return <><AppHeader title="Channels" /><section className="simple-page"><PageHeading title="Channels" description="The sources powering your developer digest." action={<button className="outline-button">+ Add channel</button>} /><div className="simple-grid">{channels.map((channel, index) => <div className="channel-card" key={channel}><div className={`channel-avatar large ${videos[index].accent}`}>{videos[index].initials}</div><div><h3>{channel}</h3><p>{index + 3} new videos this week</p></div><span className="check">✓</span></div>)}</div></section></>;
}
