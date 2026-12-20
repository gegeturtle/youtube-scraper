---
title: Digest generation
---

# Digest generation

## Overview

Dev Digest helps a developer decide what to watch in a few seconds. The **Analysis Overview** gives them a short briefing on what they can learn from the top-ranked videos. The collection below lets them inspect individual summaries, explore a topic, or open a video on YouTube.

The daily overview uses a two-pass technique. Gemini first writes a short note for each of up to three top-ranked videos. A second pass combines those notes into one paragraph.

## How it works

### From uploads to a reading list

| Step | What it contributes to the digest |
| --- | --- |
| [Video acquisition](video-acquisition.md) | The official YouTube API supplies recent uploads and metadata. The daily schedule keeps monitored channels fresh, and an individual fetch can recover a missed channel. |
| [Video analysis](video-analysis.md) | A relevance and availability check keeps the collection useful to developers. Eligible videos get a TL;DR, key points, and mentioned products that readers can scan before watching. |
| [Tag management](tag-management.md) | Shared YouTube metadata tags support discovery through search, topic filters, and highlights. The overview shows top themes by average video score alongside the generated paragraph. |
| [Video scoring](video-scoring.md) | Engagement, views per hour, and recency determine the saved order. That order puts the strongest candidates first and selects the sources for the overview. |

### How the overview gets written

The scheduled run generates the overview after processing the monitored channels. **Generate Summary** and **Refresh Summary** run the same ranking and overview steps on demand. Both save the ranking for the current Jakarta calendar day before starting Gemini.

```mermaid
flowchart LR
    A["Save today's ranking"] --> B["Pick up to 3 videos"]
    B --> C["Gemini reads each video separately"]
    C --> D["Collect short source notes"]
    D --> E["Gemini combines the notes"]
    E --> F["Save the overview paragraph"]
```

1. **Read each source.** The app sends each selected YouTube URL to Gemini as its own video input. The prompt asks for two to four sentences on the video's main ideas and what a developer could learn from them. This pass uses the video itself as evidence. Each note is trimmed to 3,000 characters before synthesis.
2. **Connect the ideas.** Gemini receives the notes in ranking order and is asked to write one **45–65 word** paragraph. The prompt asks for connections supported by the notes, a clear reason to watch, and a specific starting point when the notes support one. The word count is a prompt target. The app checks for nonempty text and flattens line breaks.
3. **Save and display.** The paragraph goes on the same daily snapshot as the scores and ranks. The page reads the saved snapshot, so opening the digest does not start a Gemini request.

### What if a source or the model fails?

With no ranked videos, the app skips Gemini and shows placeholder copy. Source calls start five seconds apart and share a **4½-minute** budget with synthesis. Each call can retry a Gemini rate limit up to twice if there is enough time left. If a source request still fails, synthesis stops and the run reports the error. The ranking was saved first, so readers can still browse video summaries. On a failed refresh of an existing snapshot, its previous paragraph can remain alongside the updated ranking.

**In the code:** [Daily prompts](../../src/module/ranking/summary-prompt.ts), [source and synthesis calls](../../src/module/ranking/summary-generation.ts), and [snapshot orchestration](../../src/module/ranking/generate-summary.ts).

## Future recommendations

- **Use tags to choose a more varied set of sources.** Group ranked videos by topic and consider both their scores and how much coverage a topic has. This can give the briefing more range when the top three videos cover the same tool.
- **Make partial summaries useful.** Record which source videos contributed and let the overview continue with the notes that succeeded. Show when a paragraph came from an earlier refresh.
- **Reuse evidence where it holds up.** Compare briefings built from saved per-video notes with ones that reread the videos. Reusing grounded notes could reduce model calls if readers get the same level of detail.
