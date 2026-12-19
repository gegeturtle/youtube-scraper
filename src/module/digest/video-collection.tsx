"use client";

import { useMemo, useState } from "react";
import { videos } from "./video-data";

export function VideoCollection() {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("All topics");
  const [sort, setSort] = useState("Most recent");
  const [visibleCount, setVisibleCount] = useState(4);
  const [expanded, setExpanded] = useState<number | null>(null);
  const filtered = useMemo(() => {
    const result = videos.filter((video) => {
      const matchesTopic = topic === "All topics" || video.topic === topic;
      const text = `${video.title} ${video.channel} ${video.summary} ${video.tools.join(" ")}`.toLowerCase();
      return matchesTopic && text.includes(query.toLowerCase());
    });
    return sort === "Oldest first" ? [...result].reverse() : result;
  }, [query, topic, sort]);

  return <section className="collection-section"><div className="section-heading"><div><div className="section-kicker plain">YOUR COLLECTION <span className="collection-count">24</span></div><h2>Latest from your channels</h2></div><button className="view-all">View all <span>→</span></button></div>
    <div className="toolbar"><label className="search-box"><span className="icon" aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(4); }} placeholder="Search videos, tools, channels..." /></label><select value={topic} onChange={(event) => { setTopic(event.target.value); setVisibleCount(4); }} aria-label="Filter by topic"><option>All topics</option>{["AI coding", "AI models", "MCP", "Frameworks", "Dev tools"].map((item) => <option key={item}>{item}</option>)}</select><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort videos"><option>Most recent</option><option>Oldest first</option></select><button className="filter-button">☷ <span>More filters</span></button></div>
    <div className="video-list">{filtered.slice(0, visibleCount).map((video) => <article className="video-card" key={video.id}><div className={`video-thumb ${video.accent}`}><span className="thumb-grid" /><span className="play">▶</span><span className="duration">{video.duration}</span></div><div className="video-body"><div className="video-topline"><span className={`topic-tag ${video.accent}`}>{video.topic}</span><span className="video-date">{video.date} · {video.time}</span></div><h3>{video.title}</h3><div className="channel-line"><span className={`channel-avatar ${video.accent}`}>{video.initials}</span><span>{video.channel}</span><span className="divider" /><span>AI summary</span></div><p className="video-summary">{video.summary}</p>{expanded === video.id && <div className="expanded-details"><strong>Key points</strong><ul>{video.points.map((point) => <li key={point}>{point}</li>)}</ul><div className="tool-row">{video.tools.map((tool) => <span key={tool}>{tool}</span>)}</div></div>}<button className="read-button" onClick={() => setExpanded(expanded === video.id ? null : video.id)}>{expanded === video.id ? "Collapse summary" : "Read summary"}<span>→</span></button></div><button className="bookmark" aria-label={`Save ${video.title}`}>♧</button></article>)}</div>
    {!filtered.length && <div className="empty-state"><span>⌕</span><strong>No videos found</strong><p>Try a different search or topic filter.</p></div>}{visibleCount < filtered.length && <button className="load-more" onClick={() => setVisibleCount((count) => count + 2)}>Load more <span>↓</span></button>}
  </section>;
}
