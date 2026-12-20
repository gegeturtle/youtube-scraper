---
title: Overview
---

# Dev Digest wiki

**Dev Digest helps software developers decide what to watch in a few seconds.** It turns recent YouTube uploads into a daily briefing and a searchable collection of short recommendations. Read the overview to see what stands out, scan a video's key points to judge whether it is useful, then open the original on YouTube.

## From uploads to recommendations

Each daily run checks the last 30 days of uploads from monitored channels through the official YouTube Data API. Gemini checks whether each video is relevant and whether it can inspect the spoken content. Eligible videos get a one-sentence takeaway, key points, and a list of tools mentioned. YouTube tags make the collection easier to browse, and a saved ranking brings recent videos with strong engagement to the top. A short overview connects the ideas from up to three top-ranked videos.

Follow the pipeline in [Video acquisition](Data%20Analytic/video-acquisition.md) → [Video analysis](Data%20Analytic/video-analysis.md) → [Tag management](Data%20Analytic/tag-management.md) → [Video scoring](Data%20Analytic/video-scoring.md) → [Digest generation](Data%20Analytic/digest-generation.md).

## How the app stays responsive and useful

| Goal | Design choice |
| --- | --- |
| **Make the digest quick to open** | The page reads saved summaries and ranks from PostgreSQL. YouTube and Gemini calls run outside the browsing path. Page sections can show a loading state while their data arrives, and the collection reveals cards in batches as readers browse. [Technology stack and architecture](Technology/tech-stack-architecture.md) |
| **Keep updates timely and provider work bounded** | The daily workflow processes monitored channels one at a time. It batches metadata lookups, reuses completed analyses, and handles provider waits in the background. [Orchestration](Technology/orchestration.md) |
| **Make progress visible** | History shows the current activity, channel or video, and progress counters. Open a run to follow the request details in a live log. [Logging and traceability](Technology/logging-and-traceability.md) |
| **Keep the collection usable through failures** | Saved summaries remain available while failed channels can be retried individually. A provider failure is recorded where it happened so you can see which part needs attention. [Error handling](Technology/error-handling.md) |

For how users sign in and share the workspace, see [Authentication and session lifecycle](Technology/authentication-and-sessions.md). To run the app locally or prepare a deployment, start with the [README](../README.md).
