---
title: Error handling
---

# Error handling

## Overview

A daily update should remain useful when one channel or video is unavailable. Dev Digest keeps data that has already been saved, logs the failure at the stage where it happened, and proceeds when the remaining work can still succeed.

## How it works

### See which part failed

| Failure | What the system does | What the reader sees |
| --- | --- | --- |
| **YouTube rejects a request, times out, or returns invalid data** | Records request details when available and marks the channel failed if the fetch cannot complete. Earlier saved pages remain. The scheduled run continues with later channels. | A failed channel or request in History. Existing video summaries remain available. |
| **The video or its spoken content is unavailable** | Saves the eligibility decision and skips generation. An unrelated video is similarly excluded. | The video stays out of the digest. |
| **Gemini returns malformed output or another provider error** | Marks the per-video stage failed, records the error, and continues with other videos. | History shows the error. Other completed video summaries remain visible. |
| **Gemini returns a rate limit** | Waits for the provider's retry delay when one is available and retries within the stage budget. | Progress can pause while the workflow waits. The request log records failed attempts and retries. |
| **Daily overview generation fails** | Keeps the ranking that was already committed. If the day already had a paragraph, it can remain saved. | The ranked collection remains usable. The overview can be missing or still show the previous paragraph for that day. |

The daily run status describes the parent workflow. It can finish with errors when a channel fails and later work completes. A generation error can fail the parent after the ranking has been saved. The [log explorer](logging-and-traceability.md) shows outcomes at each level.

### Understand the retry budget

The channel lookup sets a 10-second fetch timeout. YouTube upload and video detail requests set a 20-second timeout. For Gemini, the app uses up to two rate-limit retries per stage. It reads the provider's `RetryInfo` or a numeric `Retry-After` value and falls back to a 60-second wait. Each video analysis stage has a 10-minute budget, and each model request is capped at two minutes. Daily overview generation shares a 4½-minute budget across its source and synthesis calls. If the next wait would exhaust the budget, the app records the failure.

### Recover a failed channel

1. Find the failed channel and the first useful error in **History**.
2. Wait for the daily or mock run to finish. Resolve any key or quota issue before retrying.
3. Go to **Channels** and choose **Fetch content** on that channel's card. The retry rechecks its 30-day window and updates previously stored videos by ID.

Failed analyses can also be retried on a later fetch while the affected videos remain in the window. A video that already passed eligibility can resume at generation, and completed analyses are reused. Use **Refresh Summary** if you want the recovered videos considered for today's ranking and overview immediately.

**In the code:** [YouTube fetch error handling](../../src/module/youtube/video-fetch.ts), [Gemini provider](../../src/module/analytics/provider.ts), [per-video retry loop](../../src/workflows/fetch-channel-videos.ts), and [daily overview retry loop](../../src/module/ranking/summary-generation.ts).

## Future recommendations

- **Separate temporary limits from permanent failures.** Defer work when quota is exhausted, retry transient errors with a budget for the entire run, and surface configuration errors as soon as they occur.
- **Keep partial progress predictable.** Commit video and tag writes together per page, allow daily synthesis with the source notes that succeeded, and show when stored overview text is older than the current ranking.
