# Dev Digest

Dev Digest fetches recent uploads from followed YouTube channels, checks that each video is available and relevant to software developers, then stores a short analysis for eligible videos.

## Video analysis

The analytics module uses Gemini's standard <code>generateContent</code> API with one configurable model, defaulting to <code>gemini-3.5-flash-lite</code>. It sends the public YouTube URL as a video input and uses the free-tier synchronous API. Gemini Batch API requires the paid tier, so this app does not use batching.

Each new video is checked individually. Only videos that pass the eligibility check receive a second request for the digest analysis. Each stage has a 10-minute maximum including request time and any rate-limit waits, with up to two retries for Gemini 429 responses. The workflow reads `RetryInfo.retryDelay` (or the `Retry-After` header) and waits durably; if the delay or retry would exceed the stage limit, that video is marked failed and the workflow proceeds to the next video. The two stages together take at most about 20 minutes and five seconds for the inter-stage gap:

1. The eligibility prompt asks the model to fetch the exact YouTube URL, inspect its transcript or captions, and return timestamped transcript evidence. It excludes videos that are unrelated to software development or whose video/transcript cannot be accessed.
2. Only videos passing that check get the analysis prompt. It requests a one-sentence summary, 3–5 key points, and explicitly mentioned products. Tags come from YouTube's video metadata, are deduplicated case-insensitively, and are shared across videos.

The prompts live in <code>src/module/analytics/prompts.ts</code>. Each request prompt, response, model, status, and error is stored in <code>video_analysis_requests</code>. Topic tags are stored in <code>topic_tags</code> and linked to videos through <code>video_topic_tags</code>; the authenticated <code>GET /api/tags</code> endpoint returns each tag's ID, display name, and number of fetched videos using it. Completed, relevant, transcript-available analyses are the only records queried by the digest page. Excluded, unavailable, and failed analyses stay out of the digest. A later fetch retries failed videos that are still in the 30-day fetch window; completed or excluded videos are not analyzed again.

Gemini documents direct YouTube URL input as a preview feature currently available at no charge; pricing and rate limits may change. Check the [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) for the selected project and model. See [video understanding](https://ai.google.dev/gemini-api/docs/video-understanding).

## Video ranking

Refreshing the summary recalculates today's ranking, asks Gemini to inspect each of the top three video URLs, then synthesizes those video-grounded notes into one saved overview paragraph. Gemini accepts one YouTube URL as a video input per request, so summary generation uses three source requests and one synthesis request. These requests are logged in <code>video_analysis_requests</code> and the generated paragraph is stored on the daily ranking summary. Apply database migrations before using this feature.

The daily ranking job scores completed, relevant videos using the pure scoring module in <code>src/module/ranking/ranking.ts</code>. It combines engagement (70% default) and average views per hour (30%), normalizes each against the median of the current eligible dataset, then applies a sigmoid recency multiplier. Benchmark data is recalculated from videos inside the 30-day recency window; no fixed or historical benchmark is used. Videos beyond the window are omitted from that day's ranking.

The validated configuration defaults are: comment weight <code>3</code>, engagement weight <code>0.7</code>, recency window <code>30</code> days, decay steepness <code>12</code>, decay midpoint <code>10</code> days, and minimum recency multiplier <code>0</code>. Ranking results include per-video score breakdowns and execution metadata with adaptive benchmarks and sample counts.

An authenticated <code>GET /api/ranking</code> calculates the current Asia/Jakarta day's summary. A unique date constraint and transaction lock ensure repeat calls update that day's existing summary instead of creating duplicates. Each update atomically replaces the ordered video snapshots and score breakdowns and refreshes the reference timestamp and benchmark metadata. The digest shows all completed relevant videos: videos in the latest snapshot retain their saved rank, and videos without a saved rank follow by publication date. The digest does not calculate ranking scores while rendering. The page offers the same API trigger, and the collection can sort by saved rank, newest, or oldest. No automatic daily scheduler is configured yet, so the endpoint must be called each day for that day's summary to exist.

## Local setup

1. Install dependencies with <strong>npm install</strong>.
2. Copy <code>.env.example</code> to <code>.env</code> and set the database credentials, <code>SESSION_SECRET</code>, <code>YOUTUBE_API_KEY</code>, and <code>GEMINI_API_KEY</code>.
3. Start the local database with <strong>docker compose up -d</strong>.
4. Apply migrations with <strong>npm run db:migrate -- local</strong>.
5. Start the app with <strong>npm run dev</strong>, sign in, add channels, and choose <strong>Fetch content</strong>.

Set <code>GEMINI_MODEL</code> to another model supported by your Gemini API project if needed.

Before deploying, configure the production environment variables and apply migrations with <strong>npm run db:migrate -- prod</strong>.
