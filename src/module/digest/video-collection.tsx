"use client";

import { useMemo, useState, type MouseEvent } from "react";
import type { DigestCollectionVideo } from "@/module/analytics/repository";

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
const statisticsFormatter = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function formatCount(value: string | null) {
  return value === null ? null : statisticsFormatter.format(BigInt(value));
}

export function VideoCollection({ videos, rankingIsForToday }: { videos: DigestCollectionVideo[]; rankingIsForToday: boolean }) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("All topics");
  const [sort, setSort] = useState("Top ranked");
  const [visibleCount, setVisibleCount] = useState(6);
  const [expanded, setExpanded] = useState<string | null>(null);
  const topics = useMemo(() => [...new Set(videos.flatMap((video) => video.topicTags))].sort((a, b) => a.localeCompare(b)), [videos]);
  const tagStats = useMemo(() => {
    const stats = new Map<string, { prevalence: number; scoreTotal: number; scoredVideoCount: number }>();
    for (const video of videos) {
      const videoTags = new Map(video.topicTags.map((tag) => [tag.trim().toLowerCase(), tag]));
      for (const key of videoTags.keys()) {
        const current = stats.get(key) ?? { prevalence: 0, scoreTotal: 0, scoredVideoCount: 0 };
        current.prevalence++;
        if (rankingIsForToday && video.rankPosition !== null && video.ranking) {
          current.scoreTotal += video.ranking.finalScore;
          current.scoredVideoCount++;
        }
        stats.set(key, current);
      }
    }
    return stats;
  }, [videos, rankingIsForToday]);
  const sortTags = (tags: string[]) => [...tags].sort((a, b) => {
    const first = tagStats.get(a.trim().toLowerCase());
    const second = tagStats.get(b.trim().toLowerCase());
    const firstAverage = first && first.scoredVideoCount ? first.scoreTotal / first.scoredVideoCount : null;
    const secondAverage = second && second.scoredVideoCount ? second.scoreTotal / second.scoredVideoCount : null;
    if (firstAverage !== null && secondAverage !== null && firstAverage !== secondAverage) return secondAverage - firstAverage;
    if (firstAverage !== null && secondAverage === null) return -1;
    if (firstAverage === null && secondAverage !== null) return 1;
    return (second?.prevalence ?? 0) - (first?.prevalence ?? 0) || a.localeCompare(b);
  });
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const result = videos.filter((video) => {
      const matchesTopic = topic === "All topics" || video.topicTags.includes(topic);
      const searchable = [video.title, video.channel, video.summary, ...video.keyPoints, ...video.products, ...video.topicTags].join(" ").toLowerCase();
      return matchesTopic && searchable.includes(normalizedQuery);
    });
    if (sort === "Oldest first") return [...result].sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
    if (sort === "Most recent") return [...result].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return [...result].sort((a, b) => {
      if (a.rankPosition !== null && b.rankPosition !== null) return a.rankPosition - b.rankPosition;
      if (a.rankPosition !== null) return -1;
      if (b.rankPosition !== null) return 1;
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id);
    });
  }, [query, topic, sort, videos]);

  return <section className="collection-section">
    <div className="section-heading"><div><div className="section-kicker plain">YOUR COLLECTION <span className="collection-count">{videos.length}</span></div><h2>Videos worth watching</h2></div></div>
    <div className="toolbar">
      <label className="search-box"><span className="icon" aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(6); }} placeholder="Search videos, tools, channels..." /></label>
      <select value={topic} onChange={(event) => { setTopic(event.target.value); setVisibleCount(6); }} aria-label="Filter by topic"><option>All topics</option>{topics.map((item) => <option key={item}>{item}</option>)}</select>
      <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort videos"><option>Top ranked</option><option>Most recent</option><option>Oldest first</option></select>
    </div>
    <div className="video-list">
      {filtered.slice(0, visibleCount).map((video) => {
        const accent = accentForTopic(video.topicTags[0] ?? "other");
        const duration = formatDuration(video.duration);
        const isExpanded = expanded === video.id;
        const orderedTags = sortTags(video.topicTags);
        const toggleExpanded = () => setExpanded(isExpanded ? null : video.id);
        const handleCardClick = (event: MouseEvent<HTMLElement>) => {
          if (event.target instanceof Element && event.target.closest("a, button")) return;
          toggleExpanded();
        };
        return <article className={"video-card" + (isExpanded ? " expanded" : "")} key={video.id} onClick={handleCardClick}>
          <div className="video-card-main">
            <div className="video-media">
              <a className="video-thumb-link" href={video.videoUrl} target="_blank" rel="noreferrer" aria-label={"Watch " + video.title + " on YouTube"}>
                <div className={"video-thumb " + accent}>
              {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" loading="lazy" /> : <span className="thumb-grid" />}
              <span className="play">▶</span>{duration && <span className="duration">{duration}</span>}
                </div>
              </a>
            </div>
          <div className="video-body">
            <div className="video-topline">
              <span className="video-date">PUBLISHED {publishedFormatter.format(new Date(video.publishedAt))}</span>
                {video.rankPosition !== null && <span className="video-rank-score" title="Saved position in the latest daily ranking">Rank #{video.rankPosition}</span>}
            </div>
            <h3><a className="video-title-link" href={video.videoUrl} target="_blank" rel="noreferrer">{video.title}</a></h3>
            <div className="channel-line">
              {video.channelThumbnail ? <img className="channel-avatar-image" src={video.channelThumbnail} alt="" loading="lazy" /> : <span className={"channel-avatar " + accent}>{video.channel.slice(0, 2).toUpperCase()}</span>}
              <span>{video.channel}</span>
            </div>
            <p className="video-summary">{video.summary}</p>
            {!!video.topicTags.length && <div className="highlight-tags" aria-label="Popular video tags">
                {orderedTags.slice(0, 3).map((tag) => <span className="topic-tag" key={tag}>{tag}</span>)}
            </div>}
              {(video.viewCount !== null || video.likeCount !== null || video.commentCount !== null) && <div className="video-statistics" aria-label="YouTube video statistics">
                {video.viewCount !== null && <span><strong>{formatCount(video.viewCount)}</strong> views</span>}
                {video.likeCount !== null && <span><strong>{formatCount(video.likeCount)}</strong> likes</span>}
                {video.commentCount !== null && <span><strong>{formatCount(video.commentCount)}</strong> comments</span>}
              </div>}
          </div>
          </div>
          {isExpanded && <div className="expanded-details">
            <div className="detail-group"><strong>Key points</strong><ul>{video.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul></div>
            {!!video.products.length && <div className="detail-group"><strong>Mentioned products</strong><div className="tool-row">{video.products.map((product) => <span key={product}>{product}</span>)}</div></div>}
            {!!video.topicTags.length && <div className="detail-group"><strong>YouTube tags</strong><div className="topic-tags-row">{orderedTags.map((tag) => <span className="topic-tag" key={tag}>{tag}</span>)}</div></div>}
          </div>}
          <div className="video-card-toggle-row">
            <button className="read-button" aria-expanded={isExpanded} onClick={toggleExpanded}>{isExpanded ? "Hide details ↑" : "View key points and tags ↓"}</button>
          </div>
        </article>;
      })}
    </div>
    {!filtered.length && <div className="empty-state"><span>⌕</span><strong>{videos.length ? "No videos found" : "No analyzed videos yet"}</strong><p>{videos.length ? "Try a different search or topic filter." : "Fetch content from a channel to check and analyze its recent videos."}</p></div>}
    {visibleCount < filtered.length && <button className="load-more" onClick={() => setVisibleCount((count) => count + 6)}>Load more <span>↓</span></button>}
  </section>;
}
