import { PageHeading } from "@/component/page-heading";
import { VideoCollection } from "@/module/digest/video-collection";
import { AppHeader } from "@/component/app-header";

export default function DigestPage() {
  return <>
    <AppHeader title="Digest" />
    <PageHeading title={<>Good morning, Alex <span className="wave">✦</span></>} description="Your daily briefing on the developer tools that matter." eyebrow="UPDATED 12 MIN AGO" action={<button className="outline-button"><span className="icon">↻</span> Refresh digest</button>} />
    <section className="daily-summary"><div className="section-kicker"><span className="spark">✦</span><span>DAILY SUMMARY</span><span className="kicker-line" /><span className="muted">Tuesday, December 15</span></div><div className="summary-grid"><div className="summary-lead"><h2>Agents are becoming the new development layer.</h2><p>Today&apos;s conversation is converging around one idea: AI tools are moving past code generation and into the systems around your code. MCP is making that shift easier to integrate.</p><div className="summary-meta"><span>6 videos analyzed</span><span>·</span><span>4 topics</span><span>·</span><span>~12 min read</span></div></div><div className="timeline"><div className="timeline-item"><span className="timeline-time">09:42</span><span className="timeline-marker violet" /><div><strong>AI coding</strong><p>Agents own bigger loops</p></div></div><div className="timeline-item"><span className="timeline-time">08:16</span><span className="timeline-marker blue" /><div><strong>AI models</strong><p>Claude in production</p></div></div><div className="timeline-item"><span className="timeline-time">Yesterday</span><span className="timeline-marker orange" /><div><strong>MCP</strong><p>The missing integration layer</p></div></div></div></div></section>
    <VideoCollection />
  </>;
}
