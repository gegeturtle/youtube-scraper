---
title: Technology stack and architecture
---

# Technology stack and architecture

## Overview

Dev Digest has two paths. The browser reads a saved collection so readers can open the digest without waiting for YouTube or Gemini. Background workflows fetch videos, analyze them, and prepare the next daily snapshot. PostgreSQL connects the two paths.

## How it works

```mermaid
flowchart LR
    A["Browser: Digest, Channels, History"] <--> B["Next.js pages and API routes"]
    B <--> C[("PostgreSQL")]
    B --> D["Vercel Workflow"]
    E["Vercel Schedules"] --> D
    D --> F["YouTube Data API"]
    D --> G["Gemini API"]
    D --> C
```

| Technology | Role in Dev Digest | Why it fits |
| --- | --- | --- |
| **Next.js App Router, React, TypeScript** | Renders the dashboard, handles browser actions, and serves authenticated APIs. | One app can render saved data on the server and add client components for filters, controls, and live polling. |
| **CSS and Tailwind CSS** | Style the responsive dashboard, login, and history explorer. | Shared styles keep the layout consistent across pages. |
| **PostgreSQL and `pg`** | Store followed channels, videos, tags, analyses, rankings, sessions, and operation logs. | Keys and transactions give the app a reliable way to deduplicate videos and save daily ranking updates together. |
| **Zod** | Validates provider payloads and parts of the API and model output. | It gives the code a defined shape to work with when an external response is missing fields or returns unexpected data. |
| **Vercel Schedules and Workflow** | Start and coordinate the daily update. | A run can wait for a channel or a provider retry without holding the original HTTP request open. See [Orchestration](orchestration.md). |
| **YouTube Data API and Gemini** | Supply video metadata and inspect public video content. | The app can discover uploads through an official API and use Gemini's video input without running a separate transcript pipeline. |

### Find the right layer in the code

- [`src/app`](../../src/app) holds pages, layouts, and HTTP entry points.
- [`src/component`](../../src/component) holds shared navigation, buttons, notifications, and other UI.
- [`src/module`](../../src/module) contains feature logic. YouTube handles provider access, Analytics validates and saves model output, Ranking computes daily scores, and Scheduled Update coordinates status and history.
- [`src/workflows`](../../src/workflows) describes the sequence of background steps. [`db/migrations`](../../db/migrations) defines the persistent data model.

### Understand the workspace boundary

All signed-in users use the same followed channels and digest. The server checks a session cookie against PostgreSQL before serving protected data or accepting authenticated actions. Sessions expire after 30 days and are revoked on logout. Passwords use scrypt, and login attempts are throttled in PostgreSQL.

See [Authentication and session lifecycle](authentication-and-sessions.md) for the sign-in flow and how sessions behave across browsers.

Local development uses PostgreSQL in Docker. Vercel is the deployment target, with a hosted PostgreSQL connection and provider keys configured on the server. See the [README](../../README.md) and [environment example](../../.env.example) for setup.

## Future recommendations

- **Keep preview and production data separate.** Give preview its own database and provider budgets so test runs leave the production digest alone.
- **Add a preflight check.** Verify database connectivity, migrations, provider configuration, and the configured daily schedule before handing a deployment to reviewers.
