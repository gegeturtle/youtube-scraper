---
title: Video scoring
math: true
---

# Video scoring

## Overview

The ranking answers a practical question for a daily digest: **Which videos are worth looking at first today?** It gives more weight to how often viewers interact with a video, adds a signal for how quickly the video has accumulated views, and gives recent uploads an advantage. The score comes from saved video metrics.

The scheduled update and **Generate Summary** or **Refresh Summary** recalculate the ranking. PostgreSQL saves one snapshot per Jakarta calendar day, with a reference time, the benchmarks used, and a score breakdown for each ranked video. Running it again on the same day updates that snapshot. The collection reads the latest saved ranks and lists unranked videos afterward by publish date.

## How it works

### 1. Choose the videos and measure their age

The input is the collection of videos with completed analyses that passed the relevance and availability checks. Each run has one reference time. Let $h$ be the hours between publication and that reference, and let $d = h/24$ be the age in days. Invalid or future publication dates are excluded, as are videos older than the ranking window $D$, which defaults to **30 days**. A video exactly 30 days old is still eligible and scores zero with the default settings.

A shared reference keeps the age calculation consistent across the run. Restricting the comparison to recent videos also keeps older titles out of the benchmark. Videos can still appear in the collection as unranked.

### 2. Turn raw counts into rates

Let $v$ be views, $l$ be likes, and $c$ be comments. The comment weight $w_{\mathrm{comment}}$ defaults to 3.

$$
x_E = \frac{l + w_{\mathrm{comment}} c}{\max(1, v)}
\qquad
x_P = \frac{v}{\max(1, h)}
$$

| Signal | What it rewards | What to keep in mind |
| --- | --- | --- |
| **Engagement, $x_E$** | Weighted interactions per view. A comment counts three times as much as a like because it usually takes more effort. Dividing by views gives smaller channels a chance to compete. | A few interactions can produce a high rate on a low-view video. Comments measure activity, which can include disagreement. This weighted rate can exceed 1. |
| **Popularity, $x_P$** | Average views per hour since publication. A video that reaches the same view count sooner gets a higher rate. The one-hour floor limits spikes immediately after upload. | This uses cumulative views. It cannot tell whether attention is rising right now or arrived in an early burst. |

Missing or invalid counts remain unavailable. Engagement requires all three counts, and positive interactions with zero views invalidate that signal. Popularity needs only a valid view count. A valid zero is usable as zero.

### 3. Compare each rate to today's median

The ranking computes a separate benchmark for engagement and popularity from valid observations in the eligible set. If the median is zero but positive observations exist, it uses the median of those positive observations. If all valid observations are zero, that metric contributes zero for videos with a valid reading. A metric with no valid observations is unavailable.

For either signal $i$, use its raw rate $x_i$ and positive benchmark $b_i$ to compute its component score $S_i$:

$$
S_i = \frac{x_i}{x_i + b_i},\qquad i \in \{E, P\}
$$

At half the benchmark the score is $0.33$, at the benchmark it is $0.50$, and at twice the benchmark it is $0.67$. The median reduces the influence of extreme uploads on the benchmark. The curve then gives smaller gains to increasingly large rates so an extreme rate has a bounded effect. As the eligible set changes, the same raw rate can score differently on different days. This is a relative score.

![Two scoring curves. The benchmark score rises through 0.5 at the median. The recency multiplier declines from 1 at publication to 0 at 30 days.](assets/video-scoring-curves.svg)

### 4. Blend the available signals

With both component scores available, engagement contributes **70%** and popularity **30%**. Let $\mathcal{I}$ be the set of components that have a score and a positive weight. The implementation divides the weighted sum by the total weight of that set:

$$
S_{\mathrm{base}} = \frac{\sum_{i \in \mathcal{I}} w_i S_i}{\sum_{i \in \mathcal{I}} w_i},
\qquad w_E=0.70,\quad w_P=0.30
$$

If only popularity is available, it supplies the full base score. If neither component is available, the base score is zero. This keeps videos with missing interaction data rankable, although a video with one signal can be harder to compare fairly with a video that has both.

### 5. Apply recency and sort

The recency curve starts close to flat, drops fastest around day 10, and tapers toward zero near day 30. With the default window $D=30$, midpoint $d_0=10$, steepness $k=12$, and minimum multiplier $R_{\min}=0$, the implementation's sigmoid in days is:

$$
g(d) = \frac{1}{1 + e^{-k(d_0-d)/D}},
\qquad
R(d) = R_{\min} + (1-R_{\min})\frac{g(d)-g(D)}{g(0)-g(D)}
$$

Within the window, the rescaling makes $R(0)=1$ and $R(D)=R_{\min}$. At days 5, 10, and 15 the default multipliers are about **0.897**, **0.509**, and **0.121**. That gives new uploads time to gain traction and makes it difficult for older videos to dominate a daily feed.

$$
S_{\mathrm{final}} = S_{\mathrm{base}} \times R(d)
$$

The highest final score ranks first. Equal scores sort by newer publication date, then by video ID. The number ranges from 0 to 1 and represents priority within a run.

### Worked example

Suppose these are the only three eligible videos. Their engagement benchmark is $b_E=0.060$ and their view velocity benchmark is $b_P=50$ views per hour. The values below are rounded from the actual scoring function.

| Video | Age $d$ | Counts $v/l/c$ | Engagement $x_E$ | Views per hour $x_P$ | Base $S_{\mathrm{base}}$ | Recency $R(d)$ | Final $S_{\mathrm{final}}$ | Rank |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 days | 2,400 / 120 / 20 | 0.075 | 50 | 0.539 | 0.978 | 0.527 | 1 |
| C | 1 day | 600 / 18 / 6 | 0.060 | 25 | 0.450 | 0.991 | 0.446 | 2 |
| B | 8 days | 19,200 / 576 / 64 | 0.040 | 100 | 0.480 | 0.702 | 0.337 | 3 |

B leads on view velocity and has a higher base score than C. C moves ahead after the recency multiplier. A stays on top because it combines above-median engagement with a small age penalty.

**In the code:** [Scoring functions and defaults](../../src/module/ranking/ranking.ts), [snapshot reads and writes](../../src/module/analytics/repository.ts), and [ranking tables](../../db/migrations/011_daily_ranking_summaries.sql).

## Future recommendations

- **Make engagement more reliable on low view counts.** Pull estimates with very few views toward the cohort median until more data arrives. Compare that approach with the current handling of videos that have only one available signal.
- **Measure recent momentum directly.** Save periodic view counts so the app can compare growth over a fixed period, such as the last 24 hours. This would help surface an upload that is gaining attention late.
- **Tune with examples people can judge.** Review the top results on several days with different-sized collections. Compare comment weight, the 70/30 blend, and the recency curve against judgments about usefulness. Track whether changes push out strong videos from smaller channels or make the digest repeat the same topics.

## Footnotes · Variable reference

| Symbol | Meaning |
| --- | --- |
| $h$, $d$ | Age since publication at the ranking reference time, in hours and days respectively. $d=h/24$. |
| $v$, $l$, $c$ | Recorded views, likes, and comments for one video, respectively. |
| $w_{\mathrm{comment}}$ | Weight of a comment relative to a like when calculating engagement. The default is 3. |
| $i$, $E$, $P$ | Signal index and its two labels. $E$ means engagement and $P$ means popularity. |
| $x_i$ | Raw rate for signal $i$. $x_E$ is weighted interactions per view, and $x_P$ is average views per hour. |
| $b_i$ | Benchmark for signal $i$ from the current set of eligible videos. The normalization equation uses it when it is positive. |
| $S_i$ | Normalized score for signal $i$, between 0 and 1 when available. |
| $w_i$ | Weight assigned to signal $i$ when blending scores. By default, $w_E=0.70$ and $w_P=0.30$. |
| $\mathcal{I}$ | Set of signals with an available score and a positive blend weight. |
| $S_{\mathrm{base}}$ | Weighted blend of the scores in $\mathcal{I}$, or zero when the set is empty. |
| $D$ | Length of the ranking window in days. The default is 30. |
| $d_0$ | Age in days at which the raw sigmoid is halfway through its drop. The default is 10. |
| $k$ | Steepness of the recency curve. Larger values make the drop sharper around $d_0$. The default is 12. |
| $e$ | Euler's number, the base of the natural exponential used by the sigmoid. |
| $g(d)$ | Raw sigmoid value at age $d$, before the curve is rescaled. |
| $R_{\min}$ | Minimum recency multiplier, reached at the end of the ranking window. The default is 0. |
| $R(d)$ | Rescaled recency multiplier for a video of age $d$. It starts at 1 and reaches $R_{\min}$ at age $D$. |
| $S_{\mathrm{final}}$ | Final ranking score, calculated by multiplying $S_{\mathrm{base}}$ by $R(d)$. |
