"use client";

import { useMemo, useState } from "react";
import type { DigestVideo } from "@/module/analytics/repository";

function accentForTopic(topic: string) {
  const normalized = topic.toLowerCase();
  if (normalized.includes("mcp")) return "orange";
  if (normalized.includes("framework")) return "green";
  if (normalized.includes("model")) return "violet";
  if (normalized.includes("coding") || normalized.includes("agent")) return "blue";
  if (normalized.includes("language") || normalized.includes("developer")) return "cyan";
  return "pink";
}

function formatDuration(duration: string | null) {
  if (!duration) return "";
  const parsed = duration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!parsed) return "";
  const hours = Number(parsed[1] ?? 0);
  const minutes = Number(parsed[2] ?? 0);
  const seconds = Number(parsed[3] ?? 0);
  if (hours > 0) return [hours, minutes, seconds].map((part, index) => index === 0 ? String(part) : String(part).padStart(2, "0")).join(":");
  return [minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

const publishedFormatter = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function VideoCollection({ videos }: { videos: DigestVideo[] }) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("All topics");
  const [sort, setSort] = useState("Most recent");
  const [visibleCount, setVisibleCount] = useState(6);
  const [expanded, setExpanded] = useState<string | null>(null);
  const topics = useMemo(() => [...new Set(videos.flatMap((video) => video.topicTags))].sort((a, b) => a.localeCompare(b)), [videos]);
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const result = videos.filter((video) => {
      const matchesTopic = topic === "All topics" || video.topicTags.includes(topic);
      const searchable = [video.title, video.channel, video.summary, ...video.keyPoints, ...video.products, ...video.topicTags].join(" ").toLowerCase();
      return matchesTopic && searchable.includes(normalizedQuery);
    });
    return sort === "Oldest first" ? [...result].sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt)) : [...result].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  }, [query, topic, sort, videos]);

  return <section className="collection-section">
    <div className="section-heading"><div><div className="section-kicker plain">YOUR COLLECTION <span className="collection-count">{videos.length}</span></div><h2>Latest from your channels</h2></div></div>
    <div className="toolbar">
      <label className="search-box"><span className="icon" aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(6); }} placeholder="Search videos, tools, channels..." /></label>
      <select value={topic} onChange={(event) => { setTopic(event.target.value); setVisibleCount(6); }} aria-label="Filter by topic"><option>All topics</option>{topics.map((item) => <option key={item}>{item}</option>)}</select>
      <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort videos"><option>Most recent</option><option>Oldest first</option></select>
    </div>
    <div className="video-list">
      {filtered.slice(0, visibleCount).map((video) => {
        const accent = accentForTopic(video.topicTags[0] ?? "other");
        const duration = formatDuration(video.duration);
        const isExpanded = expanded === video.id;
        return <article className="video-card" key={video.id}>
          <a className="video-thumb-link" href={video.videoUrl} target="_blank" rel="noreferrer" aria-label={"Watch " + video.title + " on YouTube"}>
            <div className={"video-thumb " + accent}>
              {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" loading="lazy" /> : <span className="thumb-grid" />}
              <span className="play">▶</span>{duration && <span className="duration">{duration}</span>}
            </div>
          </a>
          <div className="video-body">
            <div className="video-topline">
              {video.topicTags.slice(0, 2).map((tag) => <span className={"topic-tag " + accentForTopic(tag)} key={tag}>{tag}</span>)}
              <span className="video-date">{publishedFormatter.format(new Date(video.publishedAt))}</span>
            </div>
            <h3><a className="video-title-link" href={video.videoUrl} target="_blank" rel="noreferrer">{video.title}</a></h3>
            <div className="channel-line">
              {video.channelThumbnail ? <img className="channel-avatar-image" src={video.channelThumbnail} alt="" loading="lazy" /> : <span className={"channel-avatar " + accent}>{video.channel.slice(0, 2).toUpperCase()}</span>}
              <span>{video.channel}</span><span className="divider" /><span>AI summary</span>
            </div>
            <p className="video-summary">{video.summary}</p>
            {isExpanded && <div className="expanded-details">
              <strong>Key points</strong><ul>{video.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul>
              {!!video.products.length && <><strong>Mentioned products</strong><div className="tool-row">{video.products.map((product) => <span key={product}>{product}</span>)}</div></>}
              <div className="topic-tags-row">{video.topicTags.map((tag) => <span className={"topic-tag " + accentForTopic(tag)} key={tag}>{tag}</span>)}</div>
            </div>}
            <button className="read-button" onClick={() => setExpanded(isExpanded ? null : video.id)}>{isExpanded ? "Collapse summary" : "Read summary"}<span>→</span></button>
          </div>
          <button className="bookmark" aria-label={"Save " + video.title}>♧</button>
        </article>;
      })}
    </div>
    {!filtered.length && <div className="empty-state"><span>⌕</span><strong>{videos.length ? "No videos found" : "No analyzed videos yet"}</strong><p>{videos.length ? "Try a different search or topic filter." : "Fetch content from a channel to check and analyze its recent videos."}</p></div>}
    {visibleCount < filtered.length && <button className="load-more" onClick={() => setVisibleCount((count) => count + 6)}>Load more <span>↓</span></button>}
  </section>;
}
