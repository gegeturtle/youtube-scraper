---
title: Tag management
---

# Tag management

## Overview

Tags help readers find related videos and see which topics stand out in today's digest. Dev Digest collects the tags already attached to YouTube uploads and gives each normalized tag a shared ID. That lets the app connect videos about the same topic and see how they scored as a group.

## How it works

### Follow a tag from YouTube to the database

[Video acquisition](video-acquisition.md) already fetches video metadata. It reads `snippet.tags` from that response alongside the title and statistics. This adds no separate YouTube request. The [analysis prompt](video-analysis.md) can focus on the TL;DR, key points, and mentioned products because tag generation is outside its job. That removes the need for a tag-generation instruction and output list, which can save a few prompt and response tokens per video. The two Gemini stages still run as before, and the token savings have not been measured.

```mermaid
flowchart LR
    A["YouTube metadata: snippet.tags"] --> B["Normalize each tag"]
    B --> C["topic_tags: one ID per normalized name"]
    C --> D["video_topic_tags: link videos to tags"]
    D --> E["Topic search and digest highlights"]
```

For example, `MCP Tools`, `mcp tools`, and `MCP  Tools` share the key `mcp tools`. Normalization trims surrounding spaces, lowercases the name, and collapses repeated whitespace. It keeps an uploader's spelling as the display name. Blank tags are skipped.

| Table | What it stores |
| --- | --- |
| `topic_tags` | A stable tag ID, a display name, and a unique normalized name. |
| `video_topic_tags` | A link between a video ID and a tag ID. A video can have several tags, and each video–tag pair is stored once. |

When a video is fetched again, the app replaces its tag links with the tags returned by YouTube. A video with no tags still goes through analysis. The authenticated `GET /api/tags` endpoint counts links across all fetched videos. The digest's topic picker, by comparison, lists tags from videos that made it into the collection.

### See what tags contribute to today's digest

The overview groups videos in today's ranking snapshot by tag and averages their saved video scores. If two videos tagged `MCP` score `0.8` and `0.6`, the overview reports a **0.70 average across 2 videos**. It shows the three highest averages and uses prevalence across the digest collection to break ties. Video cards use the same score-first approach and fall back to prevalence for tags without a score today.

This makes tags useful for discovery and for spotting themes among ranked videos. The current daily overview paragraph still comes from the top-ranked video URLs. The tag scores appear alongside it as a separate signal.

**In the code:** [Tag tables](../../db/migrations/009_video_topic_tags.sql), [tag acquisition](../../src/module/youtube/video-fetch.ts), and [tag statistics](../../src/module/analytics/repository.ts).

## Future recommendations

- **Use tags to choose a better mix for the daily digest.** Group ranked videos by topic and use both average score and the number of supporting videos. This could help the digest cover several themes when the top-ranked videos all discuss the same tool. Pass the chosen topic groups and vetted summaries into the overview prompt so it can explain what changed across those themes.
- **Clean up aliases and fill gaps selectively.** Map variants such as `MCP` and `Model Context Protocol` to one topic while keeping the original uploader tags. Use a small, bounded classification step only for videos with missing or unusable tags, and measure whether it improves coverage enough to justify the extra tokens.
