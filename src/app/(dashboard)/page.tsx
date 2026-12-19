import { Suspense } from "react";
import { PageHeading } from "@/component/page-heading";
import { getDigestVideos } from "@/module/analytics/repository";
import { VideoCollection } from "@/module/digest/video-collection";

const dateFormatter = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

async function DigestContent() {
  const videos = await getDigestVideos();
  const topics = [...new Set(videos.flatMap((video) => video.topicTags))];
  return <>
    <section className="daily-summary">
      <div className="section-kicker"><span className="spark">✦</span><span>ANALYSIS OVERVIEW</span><span className="kicker-line" /><span className="muted">{videos.length} analyzed videos</span></div>
      <div className="summary-grid">
        <div className="summary-lead">
          <h2>{videos.length ? "Your developer digest is ready." : "Your developer digest is getting started."}</h2>
          <p>Only videos with an accessible transcript and substantial software-development content appear here. Each card includes a concise summary, key points, products, and topic tags.</p>
          <div className="summary-meta"><span>{videos.length} included videos</span><span>·</span><span>{topics.length} topics</span><span>·</span><span>Updated as channel fetches finish</span></div>
        </div>
        <div className="timeline">
          {videos.slice(0, 3).map((video, index) => {
            const color = ["violet", "blue", "orange"][index];
            return <div className="timeline-item" key={video.id}>
              <span className="timeline-time">{dateFormatter.format(new Date(video.publishedAt))}</span><span className={"timeline-marker " + color}></span>
              <div><strong>{video.topicTags[0] ?? "Developer tools"}</strong><p>{video.title}</p></div>
            </div>;
          })}
          {!videos.length && <div className="timeline-item"><span className="timeline-time">—</span><span className="timeline-marker violet" /><div><strong>Waiting for analysis</strong><p>Fetch a channel to begin.</p></div></div>}
        </div>
      </div>
    </section>
    <VideoCollection videos={videos} />
  </>;
}

export default function DigestPage() {
  return <>
    <PageHeading personalized title="Digest" description="Your daily briefing on the developer tools that matter." eyebrow="LATEST ANALYSIS" action={<button className="outline-button"><span className="icon">↻</span> Refresh digest</button>} />
    <section className="page-content digest-content">
      <Suspense fallback={<><div className="daily-summary channel-skeleton" /><div className="video-list"><div className="channel-card channel-skeleton" /><div className="channel-card channel-skeleton" /></div></>}>
        <DigestContent />
      </Suspense>
    </section>
  </>;
}
