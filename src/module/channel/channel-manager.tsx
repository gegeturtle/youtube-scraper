"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FollowedChannel } from "@/module/youtube/schema";

const countFormatter = new Intl.NumberFormat("en-US");

export function ChannelManager({ channels, showList = true, showButton = true }: { channels: FollowedChannel[]; showList?: boolean; showButton?: boolean }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      const response = await fetch("/api/channels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setError(result.error ?? "Could not add channel."); return; }
      setUrl(""); setOpen(false); router.refresh();
    });
  }

  async function remove(channelId: string) {
    const response = await fetch("/api/channels", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channelId }) });
    if (response.ok) router.refresh();
  }

  return <>
    {showButton && <button className="outline-button" onClick={() => { setError(""); setOpen(true); }}>+ Add channel</button>}
    {showList && <><div className="channel-grid">{channels.map((channel) => <article className="channel-card" key={channel.youtubeChannelId}>{channel.thumbnailUrl ? <img className="channel-photo" src={channel.thumbnailUrl} alt="" /> : <div className="channel-avatar large">{channel.title.slice(0, 2).toUpperCase()}</div>}<div className="channel-info"><h3>{channel.title}</h3><p>{channel.customUrl ? `youtube.com/${channel.customUrl}` : "YouTube channel"}</p><small>{channel.subscriberCount ? `${countFormatter.format(Number(channel.subscriberCount))} subscribers` : "Subscriber count hidden"} · {countFormatter.format(Number(channel.videoCount ?? 0))} videos</small></div><button className="channel-remove" onClick={() => void remove(channel.youtubeChannelId)} aria-label={`Remove ${channel.title}`}>Remove</button></article>)}</div>{!channels.length && <div className="empty-state"><strong>No channels followed yet</strong><p>Add a YouTube channel to start building your digest.</p></div>}</>}
    {open && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section className="channel-modal" role="dialog" aria-modal="true" aria-labelledby="channel-modal-title"><button className="modal-close" onClick={() => setOpen(false)} aria-label="Close">×</button><div className="eyebrow"><span className="live-dot" />YOUTUBE SOURCE</div><h2 id="channel-modal-title">Add a channel</h2><p>Paste the YouTube channel profile URL you want to follow.</p><form onSubmit={submit}><label htmlFor="channel-url">Channel URL</label><input id="channel-url" type="url" placeholder="https://www.youtube.com/@handle" value={url} onChange={(event) => setUrl(event.target.value)} required autoFocus /><small>Supports YouTube @handle and /channel/UC… profile links.</small>{error && <div className="channel-form-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="modal-cancel" onClick={() => setOpen(false)}>Cancel</button><button type="submit" className="modal-submit" disabled={pending}>{pending ? "Looking up…" : "Add channel"}</button></div></form></section></div>}
  </>;
}
