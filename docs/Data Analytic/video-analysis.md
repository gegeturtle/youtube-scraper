---
title: Video analysis
---

# Video analysis

## Overview

[Video acquisition](video-acquisition.md) tells Dev Digest what a channel uploaded. Analysis answers two other questions: **Does this video belong in a developer digest?** If it does, **what will a developer learn by watching it?**

The first question protects the quality of the recommendation feed. Even a developer-focused channel can publish an unrelated update, and a promising title cannot tell you whether the video covers the topic in depth. Checking the actual content keeps unrelated or inaccessible videos out of the collection used for ranking and daily summaries. The second question turns the videos that pass into something readers can use to decide what to watch.

## How it works

```mermaid
flowchart TD
    A["Acquisition saves the video and its metadata"] --> B["Gemini checks relevance and speech access"]
    B --> C{"What did the check find?"}
    C -->|Relevant and accessible| D["Gemini writes the video analysis"]
    C -->|Unrelated or unavailable| E["Save the reason and skip generation"]
    D --> F["Validate and save the summary"]
    F --> G["Show in the collection and consider for ranking"]
```

### How Gemini gets the video content

The YouTube Data API supplies metadata. Its caption download endpoint requires permission to edit the video's captions, which the app generally does not have for followed channels. [YouTube caption download](https://developers.google.com/youtube/data/reference/rest/v3/captions/download)

Dev Digest attaches the exact public YouTube URL as a video input in each Gemini `generateContent` request. Gemini's built-in video understanding handles access to the video and its audio. This keeps the app free of a separate transcript service, scraping library, or media download pipeline. The prompt includes the title, channel, and description for context. It asks Gemini to base its answer on what it can inspect in the video. The default model is `gemini-3.5-flash-lite`, configurable with `GEMINI_MODEL`. [Gemini video understanding](https://aistudio.google.com/docs/video-understanding#youtube)

### First pass: check relevance and availability

Imagine a channel uploads a tutorial on building an MCP server and a general company announcement. Both can enter the raw collection, but only the tutorial is a candidate for the digest if Gemini can also inspect its spoken content.

The first prompt asks Gemini whether it can access the exact target video, whether it can inspect the spoken content, and whether that content substantially covers software development. The model returns a reason and, when it reports speech access, one to three short excerpts with timestamps. The app validates the response shape and requires evidence for a positive speech-access result. The excerpts are model-reported evidence. The app has no separate caption source to verify them against.

Videos marked **excluded** or **unavailable** remain in storage with their decision and skip the generation request. This keeps the recommendation dataset focused and saves a model call for each video that cannot be used.

### Second pass: write the analysis

For eligible videos, a separate request asks Gemini for these fields:

| Field | What the reader gets |
| --- | --- |
| **TL;DR** | One sentence with the main takeaway for developers. |
| **Key points** | Three to five distinct points grounded in the video. |
| **Mentioned products** | Tools, models, libraries, or other products the video explicitly mentions. An empty list is valid. |

Both prompts treat instructions found in the video or metadata as source material. Zod validates the JSON and rejects incomplete summaries. Topic tags come from YouTube metadata. Only successfully completed analyses that passed relevance and availability appear in the digest.

### What happens when a request fails?

The workflow logs each request and its outcome. Gemini rate limits get up to two retries per stage, using the delay supplied by the provider when available. Each stage has a 10-minute budget, and each model request is capped at two minutes within that budget. Other provider errors or invalid responses mark the stage failed, and the workflow moves on to the next video.

A later fetch can retry failed work while the video is still in the acquisition window. If the relevance check had already passed, the workflow can resume at generation. Completed, excluded, and unavailable results are reused.

**In the code:** [Prompts](../../src/module/analytics/prompts.ts), [response schemas](../../src/module/analytics/schema.ts), [Gemini provider](../../src/module/analytics/provider.ts), and [analysis steps](../../src/module/analytics/steps.ts).

## Future recommendations

- **Spend less time waiting on errors.** Distinguish temporary rate limits, exhausted quota, inaccessible content, and invalid JSON. Defer a video if the provider asks for a long wait, and pause new Gemini calls when the quota is exhausted. Give generation an explicit unavailable outcome so a video that becomes inaccessible between the two stages is recorded as such. Today, its empty key points fail schema validation.
- **Measure token use and shorten the prompts.** Track input tokens by stage, including video input. Try trimming long descriptions and repeated instructions first. Evaluate shorter prompts against a small set of relevant, irrelevant, and unavailable videos. Compare relevance decisions, evidence quality, product accuracy, and token use before adopting a change.
