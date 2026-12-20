# Dev Digest

[Live app](https://youtube-scraper-two.vercel.app/) · [Source repository](https://github.com/gegeturtle/youtube-scraper) · [Project wiki](https://gegeturtle.github.io/youtube-scraper/)

Dev Digest helps software developers decide what to watch on YouTube in a few seconds. Read a daily briefing, scan a video's TL;DR and key points, then open the original if it looks useful. Each card includes the thumbnail, title, channel, publish date, and link. The collection supports keyword search, a searchable topic filter, and newest-first sorting through **Most recent**.

## How it works

```text
Daily schedule → YouTube Data API → Gemini checks and summaries
               → PostgreSQL ranking and overview → Digest
```

1. **Collect.** A Vercel schedule is configured for **00:00 Asia/Jakarta (UTC+7)**. It checks each monitored channel's uploads from the past **30 days**, one channel at a time. YouTube IDs let repeat fetches update existing videos, and completed analyses are reused.
2. **Analyze.** The first prompt asks Gemini to check the exact video's relevance and spoken-content availability, with timestamped evidence. Eligible videos get a second request for a one-sentence TL;DR, 3–5 key points, and explicitly mentioned products. Tags come from YouTube metadata. [Video prompts](src/module/analytics/prompts.ts) · [Analysis wiki](docs/Data%20Analytic/video-analysis.md)
3. **Rank and brief.** Engagement, views per hour, and recency determine the default order. Gemini reads up to three top-ranked videos and combines its notes into one daily paragraph. **Refresh Summary** recalculates that day's saved snapshot from the collection. [Scoring wiki](docs/Data%20Analytic/video-scoring.md) · [Daily overview prompt](src/module/ranking/summary-prompt.ts)

Manage sources in **Channels**, with up to 10 monitored at a time. **Fetch content** updates one channel and provides a way to retry it after a daily run. **Mock schedule** in **History** runs the daily workflow on demand. Channels used during development include Code Monkey, Kevin Powell, Hussein Nasser, TechWorld with Nana, and AssemblyAI.

## Technology and reliability

**Next.js, React, and TypeScript** keep the UI and API in one app. **PostgreSQL** stores videos, ranking snapshots, sessions, and logs, so readers can browse while an update is running. **Vercel** hosts the app, and **Vercel Schedules and Workflow** handle recurring updates and retry waits. The app passes public YouTube URLs to **Gemini** for analysis. The default model is `gemini-3.5-flash-lite`, configurable through `GEMINI_MODEL`. [Architecture wiki](docs/Technology/tech-stack-architecture.md)

| If this happens | What the app does |
| --- | --- |
| YouTube rejects a request or hits a quota | Logs the failed channel and continues processing other channels. You can retry that channel after the daily run. |
| A video is inaccessible or Gemini cannot inspect speech | Saves the eligibility decision and skips generation. |
| Gemini rate-limits a request | Honors the provider's retry delay when available. Each per-video stage allows up to two retries within a 10-minute budget. |
| Gemini returns an error or malformed output | Records the failed analysis and continues with other videos. Saved summaries remain available. |

**History** shows live progress, request outcomes, and retry details. YouTube API keys are removed from logged request URLs. The app is designed around free-tier usage, with quotas set by each provider. [Logs and live progress](docs/Technology/logging-and-traceability.md) · [Error handling](docs/Technology/error-handling.md)

## Run locally

Install Node.js, npm, and Docker. Copy [`.env.example`](.env.example) to `.env`, set the local PostgreSQL password and matching `DATABASE_URL`, and add your YouTube and Gemini API keys.

```sh
npm ci
docker compose up -d postgres
npm run db:migrate -- local
npm run user:add -- reviewer "<choose-a-password-at-least-12-characters>" local
npm run dev
```

Open [localhost:3000](http://localhost:3000), sign in, add channels, and use **Mock schedule** to populate the digest.

## Deployment and wiki

The app runs on Vercel with a hosted PostgreSQL database and server-side YouTube and Gemini API keys. [`.env.example`](.env.example) documents the deployment settings and database connections. The wiki is published separately on GitHub Pages from the repository’s `docs/` directory on `main`. [Wiki source](docs/index.md)

## AI tools used

OpenAI Codex assisted with planning, implementation, debugging, and UI refinements. OpenAI ImageGen helped explore the app icon. Gemini runs the video analysis and daily briefing in the app.

## Known limitations and future work

Videos without YouTube tags remain searchable by keyword but do not contribute to tag-based recommendations. Fetches revisit the full 30-day window to refresh video statistics. Incremental fetching with periodic statistics refreshes would reduce API requests. Alerts for stale runs and exhausted quotas would make missed updates easier to spot. [Tag management wiki](docs/Data%20Analytic/tag-management.md) · [Video acquisition wiki](docs/Data%20Analytic/video-acquisition.md)
