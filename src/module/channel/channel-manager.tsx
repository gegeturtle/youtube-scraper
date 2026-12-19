"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FollowedChannel } from "@/module/youtube/schema";

const countFormatter = new Intl.NumberFormat("en-US");
type FetchState = { status: string; startedAt: string; completedAt: string | null; videosStored: number; errorMessage: string | null };

type ChannelProfileCardProps = {
  channel: FollowedChannel;
  state?: FetchState;
  onFetch: (channelId: string) => void;
  onRemove: (channelId: string) => void;
};

function ChannelProfileCard({ channel, state, onFetch, onRemove }: ChannelProfileCardProps) {
  const isRunning = state?.status === "pending" || state?.status === "running";
  const subscriberCount = channel.subscriberCount ? countFormatter.format(Number(channel.subscriberCount)) : null;
  const videoCount = countFormatter.format(Number(channel.videoCount ?? 0));
  const channelUrl = channel.customUrl
    ? `https://www.youtube.com/${channel.customUrl}`
    : `https://www.youtube.com/channel/${channel.youtubeChannelId}`;

  return (
    <article className="channel-card channel-card-managed" key={channel.youtubeChannelId}>
      <div className={`channel-run-indicator ${isRunning ? "running" : state?.status === "failed" ? "failed" : "idle"}`} title={state?.status === "failed" ? state.errorMessage ?? "Fetch failed" : undefined}>
        {isRunning ? <><span className="run-pulse" />Fetching</> : state?.completedAt ? `Updated ${new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(state.completedAt))}` : state?.status === "failed" ? "Fetch failed" : "Not fetched"}
      </div>
      <div className="channel-profile-cover" aria-hidden="true" />
      <div className="channel-profile-identity">
        <div className="channel-profile-avatar">
          {channel.thumbnailUrl ? <img className="channel-photo" src={channel.thumbnailUrl} alt="" /> : <div className="channel-avatar large">{channel.title.slice(0, 2).toUpperCase()}</div>}
        </div>
        <div className="channel-info">
          <h3>{channel.title}</h3>
          <p>{channel.customUrl ? `youtube.com/${channel.customUrl}` : "YouTube channel"}</p>
        </div>
      </div>
      <div className="channel-profile-metrics" aria-label="Channel statistics">
        <div className="channel-profile-metric">
          <strong>{subscriberCount ?? "Hidden"}</strong>
          <span>Subscribers</span>
        </div>
        <div className="channel-profile-metric">
          <strong>{videoCount}</strong>
          <span>Videos</span>
        </div>
      </div>
      <a className="channel-card-link" href={channelUrl} target="_blank" rel="noreferrer" aria-label={`Open ${channel.title} on YouTube in a new tab`} />
      <div className="channel-card-actions">
        <button className="fetch-content-button" disabled={isRunning} onClick={() => onFetch(channel.youtubeChannelId)}>
          {isRunning ? "Fetching…" : "Fetch content"}
        </button>
        <button className="channel-remove" onClick={() => onRemove(channel.youtubeChannelId)} aria-label={`Remove ${channel.title}`}>
          Remove
        </button>
      </div>
    </article>
  );
}

export function ChannelManager({ channels, fetchStates = {}, showList = true, showButton = true }: { channels: FollowedChannel[]; fetchStates?: Record<string, FetchState>; showList?: boolean; showButton?: boolean }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [states, setStates] = useState(fetchStates);
  const router = useRouter();

  useEffect(() => {
    if (!showList) return;
    let active = true;
    const poll = async () => {
      const running = Object.values(states).some((state) => state.status === "pending" || state.status === "running");
      if (!running) return;
      const results = await Promise.all(channels.map(async (channel) => {
        const response = await fetch(`/api/channels/${encodeURIComponent(channel.youtubeChannelId)}/fetch`, { cache: "no-store" });
        if (!response.ok) return null;
        const payload = await response.json();
        const run = payload.run;
        return run ? [channel.youtubeChannelId, { status: run.status, startedAt: run.started_at, completedAt: run.completed_at, videosStored: run.videos_stored, errorMessage: run.error_message }] as const : null;
      }));
      if (active) {
        const updates = results.filter((item): item is NonNullable<typeof item> => item !== null);
        setStates((previous) => {
          let changed = false;
          const next = { ...previous };
          for (const [id, state] of updates) {
            if (JSON.stringify(next[id]) !== JSON.stringify(state)) { next[id] = state; changed = true; }
          }
          return changed ? next : previous;
        });
        if (updates.some((item) => item[1].status !== "pending" && item[1].status !== "running")) router.refresh();
      }
    };
    const timer = window.setInterval(() => { void poll(); }, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [channels, router, showList, states]);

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

  async function fetchContent(channelId: string) {
    setStates((previous) => ({ ...previous, [channelId]: { status: "pending", startedAt: new Date().toISOString(), completedAt: null, videosStored: 0, errorMessage: null } }));
    try {
      const response = await fetch(`/api/channels/${encodeURIComponent(channelId)}/fetch`, { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStates((previous) => ({ ...previous, [channelId]: { ...previous[channelId], status: "failed", errorMessage: result.error ?? "Could not start fetch." } }));
        return;
      }
      router.refresh();
    } catch {
      setStates((previous) => ({ ...previous, [channelId]: { ...previous[channelId], status: "failed", errorMessage: "Could not connect to start the fetch." } }));
    }
  }

  return <>
    {showButton && <button className="outline-button" onClick={() => { setError(""); setOpen(true); }}>+ Add channel</button>}
    {showList && <>
      <div className="channel-grid">
        {channels.map((channel) => <ChannelProfileCard key={channel.youtubeChannelId} channel={channel} state={states[channel.youtubeChannelId]} onFetch={fetchContent} onRemove={remove} />)}
      </div>
      {!channels.length && <div className="empty-state"><strong>No channels followed yet</strong><p>Add a YouTube channel to start building your digest.</p></div>}
    </>}
    {open && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section className="channel-modal" role="dialog" aria-modal="true" aria-labelledby="channel-modal-title"><button className="modal-close" onClick={() => setOpen(false)} aria-label="Close">×</button><div className="eyebrow"><span className="live-dot" />YOUTUBE SOURCE</div><h2 id="channel-modal-title">Add a channel</h2><p>Paste the YouTube channel profile URL you want to follow.</p><form onSubmit={submit}><label htmlFor="channel-url">Channel URL</label><input id="channel-url" type="url" placeholder="https://www.youtube.com/@handle" value={url} onChange={(event) => setUrl(event.target.value)} required autoFocus /><small>Supports YouTube @handle and /channel/UC… profile links.</small>{error && <div className="channel-form-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="modal-cancel" onClick={() => setOpen(false)}>Cancel</button><button type="submit" className="modal-submit" disabled={pending}>{pending ? "Looking up…" : "Add channel"}</button></div></form></section></div>}
  </>;
}
