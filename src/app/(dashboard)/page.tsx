import { Suspense } from "react";
import { PageHeading } from "@/component/page-heading";
import { getDigestCollection } from "@/module/analytics/repository";
import { VideoCollection } from "@/module/digest/video-collection";
import { RankingTriggerButton } from "@/module/ranking/ranking-trigger";

async function DigestContent() {
  const { dailyRanking, videos, rankingIsForToday } = await getDigestCollection();
  const topics = [...new Set(videos.flatMap((video) => video.topicTags))];
  const tagScores = new Map<string, { name: string; scoreTotal: number; videoCount: number }>();
  const tagPrevalence = new Map<string, number>();
  for (const video of videos) {
    const videoTags = new Map(video.topicTags.map((tag) => [tag.trim().toLowerCase(), tag]));
    for (const [key] of videoTags) tagPrevalence.set(key, (tagPrevalence.get(key) ?? 0) + 1);
    if (!rankingIsForToday || video.rankPosition === null || !video.ranking) continue;
    for (const [key, name] of videoTags) {
      const current = tagScores.get(key) ?? { name, scoreTotal: 0, videoCount: 0 };
      current.scoreTotal += video.ranking.finalScore;
      current.videoCount++;
      tagScores.set(key, current);
    }
  }
  const topTags = [...tagScores.entries()]
    .map(([key, stats]) => ({ key, ...stats, averageScore: stats.scoreTotal / stats.videoCount }))
    .sort((a, b) => b.averageScore - a.averageScore || (tagPrevalence.get(b.key) ?? 0) - (tagPrevalence.get(a.key) ?? 0) || a.name.localeCompare(b.name))
    .slice(0, 3);
  const overviewDescription = "Explore what it takes to build more resilient backend systems, discover how modern rendering techniques are pushing the boundaries of game development, and see how AI-powered tools are reshaping everyday engineering workflows. Today's digest brings together practical insights, emerging technologies, and fresh engineering perspectives to help you expand your technical knowledge, challenge familiar approaches, and stay ahead in an ever-evolving software development landscape.";
  const summaryDate = dailyRanking
    ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
        .format(new Date(`${dailyRanking.rankingDate}T00:00:00Z`))
    : null;
  return <>
    <section className="daily-summary">
      <div className="section-kicker"><span className="spark">✦</span><span>ANALYSIS OVERVIEW</span>{summaryDate && <><span className="kicker-line" /><span className="muted">Jakarta, {summaryDate}</span></>}</div>
      <div className="summary-grid">
        <div className="summary-lead">
          <div className="summary-title-row"><h2>{videos.length ? "Your developer digest is ready." : dailyRanking ? "No analyzed videos are available yet." : "Today’s ranking has not been calculated yet."}</h2></div>
          <p>{overviewDescription}</p>
          <div className="summary-meta">
            <div className="summary-stat"><strong>{videos.length}</strong><span>analyzed</span></div>
            <div className="summary-stat"><strong>{dailyRanking?.videos.length ?? 0}</strong><span>ranked</span></div>
            <div className="summary-stat"><strong>{topics.length}</strong><span>topics</span></div>
            {dailyRanking && <div className="summary-stat"><strong>{dailyRanking.metadata.benchmarkEligibleVideoCount}</strong><span>benchmarks</span></div>}
          </div>
        </div>
        <div className="timeline">
          {topTags.map((tag, index) => {
            const color = ["violet", "blue", "orange"][index];
            return <div className="timeline-item" key={tag.key}>
              <span className={"timeline-rank rank-" + (index + 1)}>#{index + 1}</span><span className={"timeline-marker " + color}></span>
              <div><strong>{tag.name}</strong><p>{tag.averageScore.toFixed(2)} average score across {tag.videoCount} {tag.videoCount === 1 ? "video" : "videos"}</p></div>
            </div>;
          })}
          {!topTags.length && <div className="timeline-item"><span className="timeline-time">—</span><span className="timeline-marker violet" /><div><strong>No scored tags yet</strong><p>Refresh the daily summary to see average tag scores.</p></div></div>}
        </div>
      </div>
    </section>
    <VideoCollection videos={videos} rankingIsForToday={rankingIsForToday} />
  </>;
}

export default function DigestPage() {
  return <>
    <PageHeading personalized title="Digest" description="Your daily briefing on the developer tools that matter." eyebrow="LATEST ANALYSIS" action={<RankingTriggerButton />} />
    <section className="page-content digest-content">
      <Suspense fallback={<><div className="daily-summary channel-skeleton" /><div className="video-list"><div className="channel-card channel-skeleton" /><div className="channel-card channel-skeleton" /></div></>}>
        <DigestContent />
      </Suspense>
    </section>
  </>;
}
