---
title: Orchestration
---

# Orchestration

## Overview

Orchestration decides **what runs, in what order, and what happens when a step needs to wait**. Vercel Schedules provides the daily trigger. The Workflow SDK coordinates the run after that trigger fires. The application stores its own run and request records so the dashboard can show progress. [Vercel Schedules](https://vercel.com/docs/schedules) · [Vercel Workflows](https://vercel.com/docs/workflows)

## How it works

### Choose a trigger

| Trigger | Work it starts |
| --- | --- |
| **Daily schedule** | Starts the full update on the schedule configured for **00:00 Asia/Jakarta (UTC+7)**. |
| **Mock schedule** | Starts the same full update from History and records it as a mock. |
| **Fetch content** | Starts the shared fetch and analysis workflow for one followed channel. |
| **Generate Summary** or **Refresh Summary** | Recalculates the ranking and writes the overview from saved videos. This action does not start a channel fetch. |

The daily schedule lives in [`vercel.json`](../../vercel.json). The kickoff handler creates a run record and starts the workflow. Manual and mock starts can return a run ID promptly so the browser can track the work in the background.

### Follow a daily run

```mermaid
flowchart TD
    A["Daily schedule or mock trigger"] --> B["Create daily run and read monitored channels"]
    B --> C["Start one channel workflow"]
    C --> D["Fetch and store recent uploads"]
    D --> E["Check relevance and analyze eligible videos"]
    E --> F{"More monitored channels?"}
    F -->|Yes| C
    F -->|No| G["Save ranking and generate daily overview"]
    G --> H["Record final outcome"]
```

The parent workflow waits for each child before starting the next. That limits the number of active channel jobs within the run and makes it easier to tell which source is being processed. If a channel already has an active fetch, the parent checks again every 15 seconds. If a channel fails, the parent records the failure and moves on. After processing the list, it still attempts the summary.

### Understand the safeguards

| Risk | Safeguard |
| --- | --- |
| The same scheduled delivery arrives again | The schedule execution ID is unique in PostgreSQL, so a repeat delivery reuses the stored run record. |
| Two requests try to fetch the same channel | A database lock and unique index limit the channel to one pending or running fetch. |
| A user starts overlapping work from the dashboard | The UI disables the manual controls during scheduled or mock runs. The relevant routes also check whether a daily update is active. |
| Two requests try to generate the daily overview | Summary generation takes a PostgreSQL advisory lock. The ranking snapshot has one record per Jakarta date. |

The channel workflow uses durable sleeps between provider requests and for per-video rate-limit delays. The summary step has its own shorter time budget. These are separate retry paths, covered in [Error handling](error-handling.md).

**In the code:** [Daily workflow](../../src/workflows/scheduled-update.ts), [channel workflow](../../src/workflows/fetch-channel-videos.ts), and [summary entry point](../../src/module/ranking/generate-summary.ts).

## Future recommendations

- **Give stale runs a recovery path.** Bound the wait for an existing channel job and reconcile database statuses with Workflow when a job ends unexpectedly.
- **Add a database guard for daily start races.** The active-run check in the browser-facing mock route and the schedule execution ID handle different cases. A shared atomic start guard would also cover a mock and a scheduled delivery arriving together.
