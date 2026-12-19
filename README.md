# Dev Digest

Dev Digest fetches recent uploads from followed YouTube channels, checks that each video is available and relevant to software developers, then stores a short analysis for eligible videos.

## Video analysis

The analytics module uses Google's Gemini Interactions API. Set <code>GEMINI_API_KEY</code> and configure the ordered model list in <code>GEMINI_MODELS</code>. Requests rotate across Gemini 3.5 Flash-Lite, 3.6 Flash, and 3.8 Flash. A 429 quota response retries that inference on the next model; each attempt is logged separately. Each inference sends the target YouTube URL as a video input and enables Gemini URL Context. Google Search grounding is not enabled because it is unavailable on the Gemini API free tier for Gemini 3 models.

Each newly fetched video first gets an eligibility model request. Only videos that pass this gate get a second model request:

1. The eligibility prompt asks the model to fetch the exact YouTube URL, inspect its transcript or captions, and return timestamped transcript evidence. It excludes videos that are unrelated to software development or whose video/transcript cannot be accessed.
2. Only videos passing that check get the analysis prompt. It requests a one-sentence summary, 3–5 key points, explicitly mentioned products, and topic tags.

The prompts live in <code>src/module/analytics/prompts.ts</code>. Each request prompt, model response, status, and error is stored in <code>video_analysis_requests</code>. Completed, relevant, transcript-available analyses are the only records queried by the digest page. Excluded, unavailable, and failed analyses stay out of the digest. A later fetch retries failed analyses; completed or excluded videos are not analyzed again.

Gemini currently documents direct YouTube URL input as a preview feature available at no charge; pricing and rate limits may change. Check the [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) for the selected project and model. See [video understanding](https://ai.google.dev/gemini-api/docs/video-understanding) and [URL Context](https://ai.google.dev/gemini-api/docs/url-context).

## Local setup

1. Install dependencies with <strong>npm install</strong>.
2. Copy <code>.env.example</code> to <code>.env</code> and set the database credentials, <code>SESSION_SECRET</code>, <code>YOUTUBE_API_KEY</code>, and <code>GEMINI_API_KEY</code>.
3. Start the local database with <strong>docker compose up -d</strong>.
4. Apply migrations with <strong>npm run db:migrate -- local</strong>.
5. Start the app with <strong>npm run dev</strong>, sign in, add channels, and choose <strong>Fetch content</strong>.

Set <code>GEMINI_MODELS</code> to a comma-separated ordered list of models supported by your Gemini API project if needed.

Before deploying, configure the production environment variables and apply migrations with <strong>npm run db:migrate -- prod</strong>.
