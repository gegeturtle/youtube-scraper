---
title: Logging and traceability
---

# Logging and traceability

## Overview

The History screen lets you follow a daily or mock run as it happens. A single activity line shows what the app is doing and which channel or video it is working on. You can then open the log to see the request behind that activity. Run records stay available after the job finishes, even if you close the browser while it runs.

## How it works

### Follow a run through its IDs

```mermaid
flowchart TD
    A["Scheduled or mock run"] --> B["One child record per channel"]
    B --> C["Channel fetch run"]
    C --> D["YouTube request logs"]
    C --> E["Gemini relevance and analysis requests"]
    A --> F["Daily ranking summary"]
    F --> G["Gemini source notes and synthesis requests"]
```

| Record | What you can learn from it |
| --- | --- |
| `scheduled_update_runs` | The trigger type, workflow ID, current stage, timestamps, outcome, and linked daily summary. |
| `scheduled_update_channel_runs` and `channel_fetch_runs` | Which channel ran, its fetch and workflow IDs, the number of videos stored or refreshed, and any channel failure. |
| `youtube_request_logs` | When a request ran, the URL with its API key removed, HTTP status when available, and error details. |
| `video_analysis_requests` | The Gemini stage, model, request payload, response excerpt, HTTP status, and error. Each provider attempt gets its own record. |

Channel requests join to a specific fetch run. Daily overview requests join through the summary ID and the run's time bounds because same-day refreshes can share a summary ID. The History list covers scheduled and mock runs. A standalone channel fetch is visible through the channel card's fetch status.

### Follow live progress

Suppose a mock run is working through several channels. The History card can go from **Fetching uploads from Code Monkey** to **Analyzing a video** with the video title, then to **Writing today's digest summary**. The app builds that line from the current workflow stage, active channel, and latest recorded provider request. Once the run ends, the same spot shows the outcome and elapsed time.

| Where you are | What updates |
| --- | --- |
| **History card** | While History has a pending or running job, it polls every **2.5 seconds**. The activity line, channels processed, videos fetched, analysis success rate, errors, and retries update together. Starting a mock also adds a pending card immediately, so you can follow it without reloading. |
| **View full log** | The explorer groups requests under their channel or the daily summary. It polls every **5 seconds** while open on an active run. Select a branch or request to see its status, timestamps, and recorded details. |
| **Channels and Digest controls** | A shared status check polls every **2.5 seconds** to keep actions such as **Fetch content**, **Mock schedule**, and **Refresh Summary** in sync with the daily update. A channel card also shows when a fetch on that channel is running. |

The updates use short polls against saved run state. The History list can stay compact while the full request payloads and responses load only when you open the explorer. If a History poll fails, the last known run state stays visible while the next poll retries.

### Read the statuses

A run can finish even when some requests failed. For example, the explorer shows a failed Gemini attempt followed by a successful retry. Both attempts count in the request statistics, and their branch can show partial success. A relevance check that successfully excludes an unrelated video is a successful request. The video simply stays out of the digest.

### Diagnose a missing or stale result

1. Open **History** and check whether the last daily update reached the summary stage.
2. Open **View full log** and expand the relevant channel or daily summary branch.
3. Find the failed request or review the model output. If a channel fetch failed, use [the recovery steps](error-handling.md#recover-a-failed-channel) after the daily run ends.

The Gemini payload and response can contain source material. Treat detailed exports as workspace data. Use [the history repository](../../src/module/scheduled-update/repository.ts) to trace the joins and [the log explorer](../../src/module/scheduled-update/component/log-explorer.tsx) to see how it groups entries.

## Future recommendations

- **Attach explicit run IDs to summary requests.** Correlate each Gemini request with its invocation directly, even when a daily snapshot is refreshed several times.
- **Separate attempts from outcomes in the UI.** Show how many distinct videos succeeded alongside request failures and retries so the numbers are easier to compare.
- **Set a retention and redaction policy.** Keep short operational metadata for longer and expire detailed provider payloads sooner. Add alerts for stale runs and repeated provider errors.
