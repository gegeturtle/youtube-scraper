---
title: Video acquisition
---

# Video acquisition

## Overview

Before Dev Digest can summarize a video, it needs to know the video exists. Acquisition is the step that finds recent uploads on followed YouTube channels and saves their titles, tags, and engagement counts. The analysis step then decides which videos belong in the digest.

Think of a channel’s **uploads playlist** as its feed. Dev Digest reads that feed through the official YouTube Data API and checks the latest 30 days. The daily schedule checks every monitored channel. If one channel fails, you can fetch it again on its own.

## How it works

### Follow a channel once

In **Channels**, paste a YouTube URL such as `https://www.youtube.com/@CodeMonkeyUnity`. The app also accepts `/channel/UC…` URLs. It checks the host and path, then uses [`channels.list`](https://developers.google.com/youtube/data/reference/rest/v3/channels/list) to look up the channel profile and uploads playlist. It stores the channel under its canonical YouTube ID, so the handle and channel ID can point to the same saved source. Subsequent fetches already know which playlist to read.

The requests run on the server with a YouTube API key. The official API gives the app structured data and page tokens, so it can find uploads without parsing YouTube pages. You can monitor up to **10 channels** at once. Additional channels can still be followed and fetched manually.

### How far back does a fetch look?

Every channel fetch sets a cutoff **30 days before that fetch started**. For example, a run that starts on December 20 at 10:00 WIB looks for uploads published since November 20 at 10:00 WIB. The cutoff stays fixed throughout that run. The app uses the video's publication timestamp from the playlist item when available and falls back to the playlist snippet timestamp.

```mermaid
flowchart TD
    A["Read a page from the uploads playlist"] --> B["Keep uploads within 30 days"]
    B --> C["Fetch details for those IDs in one batch"]
    C --> D["Save or update videos by YouTube ID"]
    D --> E{"Older upload found or playlist ended?"}
    E -->|No| A
    E -->|Yes| F["Send collected video URLs to analysis"]
```

[`playlistItems.list`](https://developers.google.com/youtube/data/reference/rest/v3/playlistItems/list) supplies up to 50 entries at a time. For each page, the app makes one [`videos.list`](https://developers.google.com/youtube/data/reference/rest/v3/videos/list) request for the in-window IDs, if there are any. This avoids making a separate detail request for every video. If a page contains both recent and older uploads, the recent ones are still saved before pagination stops. That early stop assumes newer uploads appear before older uploads across playlist pages.

Two runs can see the same upload because they both check the full 30-day window. The YouTube video ID tells PostgreSQL to update the existing row, including its latest metadata JSON, views, likes, comments, and normalized tags. Missing counts stay empty. Older videos remain in storage, and the analysis workflow reuses completed summaries.

### When should you fetch one channel?

| Use | What happens |
| --- | --- |
| **Daily schedule** | The configured Vercel schedule starts at **00:00 Asia/Jakarta (UTC+7)**. It fetches the monitored channels one at a time, then attempts to generate the daily ranking and digest. |
| **Fetch content** | Fetches one channel, even if monitoring is off. Use it after adding a channel or to retry a channel that failed during the daily run. |
| **Mock schedule** | Runs the daily flow on demand from **History** and labels the run as a mock. |

All three use the same [channel fetch workflow](../../src/workflows/fetch-channel-videos.ts). Each channel can have one pending or running fetch. A repeat manual request returns the existing run, and the daily workflow waits if a channel is already fetching. Vercel deliveries with the same execution ID share one daily run.

### Recover a failed channel

Suppose YouTube times out halfway through a channel. The pages it already saved remain in PostgreSQL. The channel is marked failed, and the daily workflow moves on to the next channel.

Once the daily run finishes, find the failed channel in **History**, then open **Channels** and choose **Fetch content** on that channel’s card. This scans the channel’s 30-day window again and updates any videos that were already saved. The run log shows request details and errors, with API keys removed from logged URLs. A successfully fetched video still needs to pass the relevance and availability checks before it appears in the digest.

**In the code:** [YouTube provider](../../src/module/youtube/provider.ts), [acquisition step](../../src/module/youtube/video-fetch.ts), [daily workflow](../../src/workflows/scheduled-update.ts), and [schedule configuration](../../vercel.json).

## Future recommendations

- **Remember where each channel left off.** Use a short overlap after the last successful fetch so late uploads still get picked up. Keep the 30-day scan for new channels and recovery, and refresh statistics separately when rankings need newer counts.
- **Retry temporary failures automatically.** Alert on stale channels, missing video IDs, or repeated quota errors. Retry the affected channel so the rest of the daily run can keep moving.
- **Save each page in one transaction.** Commit video details and tag links together, and test pages with dates on both sides of the cutoff so the early stop is easier to validate.
