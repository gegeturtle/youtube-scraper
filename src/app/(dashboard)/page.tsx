import { Suspense } from "react";
import { PageHeading } from "@/component/page-heading";
import { getDigestCollection } from "@/module/analytics/repository";
import { VideoCollection } from "@/module/digest/video-collection";
import { RankingTriggerButton } from "@/module/ranking/ranking-trigger";

const dateFormatter = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

async function DigestContent() {
  const { dailyRanking, videos, rankingIsForToday } = await getDigestCollection();
  const latestVideos = [...videos].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const topics = [...new Set(videos.flatMap((video) => video.topicTags))];
  return <>
    <section className="daily-summary">
      <div className="section-kicker"><span className="spark">✦</span><span>ANALYSIS OVERVIEW</span><span className="kicker-line" /><span className="muted">{videos.length} analyzed videos</span></div>
      <div className="summary-grid">
        <div className="summary-lead">
          <h2>{videos.length ? "Your developer digest is ready." : dailyRanking ? "No analyzed videos are available yet." : "Today’s ranking has not been calculated yet."}</h2>
          <p>The daily snapshot ranks recent videos by engagement, viewing momentum, and recency.</p>
          <div className="summary-meta"><span>{videos.length} analyzed videos</span><span>·</span><span>{dailyRanking?.videos.length ?? 0} ranked in latest snapshot</span><span>·</span><span>{topics.length} topics</span>{dailyRanking && <><span>·</span><span>Benchmarks from {dailyRanking.metadata.benchmarkEligibleVideoCount} recent videos</span><span>·</span><span>Jakarta day {dailyRanking.rankingDate}</span></>}</div>
        </div>
        <div className="timeline">
          {latestVideos.slice(0, 3).map((video, index) => {
            const color = ["violet", "blue", "orange"][index];
            return <div className="timeline-item" key={video.id}>
              <span className="timeline-time">{dateFormatter.format(new Date(video.publishedAt))}</span><span className={"timeline-marker " + color}></span>
              <div><strong>{video.topicTags[0] ?? "Developer tools"}</strong><p>{video.title}</p></div>
            </div>;
          })}
          {!videos.length && <div className="timeline-item"><span className="timeline-time">—</span><span className="timeline-marker violet" /><div><strong>Waiting for a ranking</strong><p>Calculate today&apos;s daily summary to begin.</p></div></div>}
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
