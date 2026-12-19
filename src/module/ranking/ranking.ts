import { z } from "zod";

export const rankingConfigSchema = z.object({
  commentWeight: z.number().finite().nonnegative(),
  engagementWeight: z.number().finite().min(0).max(1),
  recencyWindowDays: z.number().finite().positive(),
  decaySteepness: z.number().finite().positive(),
  decayMidpointDays: z.number().finite().nonnegative(),
  minimumMultiplier: z.number().finite().min(0).max(1),
}).strict().superRefine((config, context) => {
  if (config.decayMidpointDays > config.recencyWindowDays) {
    context.addIssue({
      code: "custom",
      path: ["decayMidpointDays"],
      message: "Must be between zero and recencyWindowDays.",
    });
  }
});

export type RankingConfig = z.infer<typeof rankingConfigSchema>;

export const DEFAULT_RANKING_CONFIG: RankingConfig = Object.freeze({
  commentWeight: 3,
  engagementWeight: 0.7,
  recencyWindowDays: 30,
  decaySteepness: 12,
  decayMidpointDays: 10,
  minimumMultiplier: 0,
});

export function validateRankingConfig(config: unknown = DEFAULT_RANKING_CONFIG): RankingConfig {
  return rankingConfigSchema.parse(config);
}

export type RankingVideo = {
  id?: string;
  publishedAt: string | Date | number;
  viewCount?: string | number | null;
  likeCount?: string | number | null;
  commentCount?: string | number | null;
};

export type MetricState = "valid" | "missing" | "invalid";
export type ScoreAvailability = "available" | "unavailable";

export type VideoScoreBreakdown = {
  ageHours: number;
  ageDays: number;
  engagementRate: number | null;
  engagementScore: number | null;
  viewVelocity: number | null;
  popularityScore: number | null;
  recencyMultiplier: number;
  baseScore: number;
  finalScore: number;
  metricAvailability: {
    engagement: ScoreAvailability;
    popularity: ScoreAvailability;
  };
  validation: {
    viewCount: MetricState;
    likeCount: MetricState;
    commentCount: MetricState;
    engagementRate: MetricState;
    viewVelocity: MetricState;
    issues: string[];
  };
  baseScoreReason: string | null;
};

export type RankingResult<T> = { video: T; score: VideoScoreBreakdown };
export type ExcludedRankingVideo<T> = { video: T; reason: "invalid_publication_timestamp" | "future_publication_timestamp" | "outside_recency_window" };

export type RankingExecutionMetadata = {
  referenceTimestamp: string;
  configuration: RankingConfig;
  engagementBenchmark: number | null;
  velocityBenchmark: number | null;
  rankedVideoCount: number;
  excludedVideoCount: number;
  benchmarkEligibleVideoCount: number;
  validEngagementObservationCount: number;
  engagementBenchmarkObservationCount: number;
  engagementPositiveOnlyFallback: boolean;
  validVelocityObservationCount: number;
  velocityBenchmarkObservationCount: number;
  velocityPositiveOnlyFallback: boolean;
};

export type RankingExecution<T> = {
  results: RankingResult<T>[];
  excludedVideos: ExcludedRankingVideo<T>[];
  metadata: RankingExecutionMetadata;
};

type MetricValue = { state: MetricState; value: number | null };
type Benchmark = {
  value: number | null;
  validObservationCount: number;
  benchmarkObservationCount: number;
  positiveOnlyFallback: boolean;
  allValidValuesZero: boolean;
};

type PreparedVideo<T> = {
  video: T;
  id: string;
  publishedAtMs: number;
  ageHours: number;
  ageDays: number;
  viewCount: MetricValue;
  likeCount: MetricValue;
  commentCount: MetricValue;
  engagementRate: number | null;
  engagementState: MetricState;
  viewVelocity: number | null;
  viewVelocityState: MetricState;
  issues: string[];
};

function readMetric(value: unknown): MetricValue {
  if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return { state: "missing", value: null };
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.trim()) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 0) return { state: "invalid", value: null };
  return { state: "valid", value: parsed };
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[middle];
  return sorted[middle - 1] / 2 + sorted[middle] / 2;
}

function calculateBenchmark(values: number[]): Benchmark {
  const validValues = values.filter((value) => Number.isFinite(value) && value >= 0);
  const initialMedian = median(validValues);
  if (initialMedian === null) {
    return { value: null, validObservationCount: 0, benchmarkObservationCount: 0, positiveOnlyFallback: false, allValidValuesZero: false };
  }
  if (initialMedian > 0) {
    return { value: initialMedian, validObservationCount: validValues.length, benchmarkObservationCount: validValues.length, positiveOnlyFallback: false, allValidValuesZero: false };
  }

  const positiveValues = validValues.filter((value) => value > 0);
  if (!positiveValues.length) {
    return { value: null, validObservationCount: validValues.length, benchmarkObservationCount: 0, positiveOnlyFallback: false, allValidValuesZero: true };
  }
  return {
    value: median(positiveValues),
    validObservationCount: validValues.length,
    benchmarkObservationCount: positiveValues.length,
    positiveOnlyFallback: true,
    allValidValuesZero: false,
  };
}

function saturatingScore(value: number | null, benchmark: Benchmark) {
  if (value === null) return null;
  if (benchmark.value === null) return benchmark.allValidValuesZero ? 0 : null;
  if (benchmark.value <= 0) return null;
  if (value === 0) return 0;
  return value >= benchmark.value
    ? 1 / (1 + benchmark.value / value)
    : (value / benchmark.value) / (1 + value / benchmark.value);
}

function sigmoid(value: number) {
  if (value >= 0) return 1 / (1 + Math.exp(-value));
  const exp = Math.exp(value);
  return exp / (1 + exp);
}

function calculateRecencyMultiplier(ageDays: number, config: RankingConfig) {
  if (ageDays <= 0) return 1;
  if (ageDays >= config.recencyWindowDays) return config.minimumMultiplier;

  const x = Math.max(0, Math.min(1, 1 - ageDays / config.recencyWindowDays));
  const midpoint = 1 - config.decayMidpointDays / config.recencyWindowDays;
  const atZero = sigmoid(config.decaySteepness * (0 - midpoint));
  const atOne = sigmoid(config.decaySteepness * (1 - midpoint));
  const denominator = atOne - atZero;
  const normalized = denominator > 0 && Number.isFinite(denominator)
    ? Math.max(0, Math.min(1, (sigmoid(config.decaySteepness * (x - midpoint)) - atZero) / denominator))
    : x;
  return config.minimumMultiplier + (1 - config.minimumMultiplier) * normalized;
}

function prepareVideo<T extends RankingVideo>(video: T, referenceMs: number, config: RankingConfig): PreparedVideo<T> | ExcludedRankingVideo<T> {
  const publishedAtMs = video.publishedAt instanceof Date
    ? video.publishedAt.getTime()
    : typeof video.publishedAt === "number" ? video.publishedAt : Date.parse(video.publishedAt);
  if (!Number.isFinite(publishedAtMs) || !Number.isFinite(new Date(publishedAtMs).getTime())) return { video, reason: "invalid_publication_timestamp" };
  if (publishedAtMs > referenceMs) return { video, reason: "future_publication_timestamp" };

  const ageMs = Math.max(0, referenceMs - publishedAtMs);
  const ageHours = ageMs / 3_600_000;
  const ageDays = ageMs / 86_400_000;
  if (ageDays > config.recencyWindowDays) return { video, reason: "outside_recency_window" };

  const viewCount = readMetric(video.viewCount);
  const likeCount = readMetric(video.likeCount);
  const commentCount = readMetric(video.commentCount);
  const issues: string[] = [];

  if (viewCount.state === "invalid") issues.push("View count is negative or not finite.");
  if (likeCount.state === "invalid") issues.push("Like count is negative or not finite.");
  if (commentCount.state === "invalid") issues.push("Comment count is negative or not finite.");

  let engagementRate: number | null = null;
  let engagementState: MetricState = "valid";
  if ([viewCount, likeCount, commentCount].some((metric) => metric.state === "invalid")) {
    engagementState = "invalid";
  } else if ([viewCount, likeCount, commentCount].some((metric) => metric.state === "missing")) {
    engagementState = "missing";
  } else {
    const views = viewCount.value!;
    const likes = likeCount.value!;
    const comments = commentCount.value!;
    if (views === 0 && (likes > 0 || comments > 0)) {
      engagementState = "invalid";
      issues.push("Positive interactions with zero views make the engagement rate invalid.");
    } else {
      const rate = (likes + config.commentWeight * comments) / Math.max(1, views);
      if (Number.isFinite(rate) && rate >= 0) engagementRate = rate;
      else {
        engagementState = "invalid";
        issues.push("Calculated engagement rate is not finite.");
      }
    }
  }

  let viewVelocity: number | null = null;
  let viewVelocityState: MetricState = viewCount.state;
  if (viewCount.value !== null) {
    const velocity = viewCount.value / Math.max(1, ageHours);
    if (Number.isFinite(velocity) && velocity >= 0) viewVelocity = velocity;
    else {
      viewVelocityState = "invalid";
      issues.push("Calculated view velocity is not finite.");
    }
  }

  return {
    video,
    id: typeof video.id === "string" ? video.id : "",
    publishedAtMs,
    ageHours,
    ageDays,
    viewCount,
    likeCount,
    commentCount,
    engagementRate,
    engagementState,
    viewVelocity,
    viewVelocityState,
    issues,
  };
}

export function rankVideos<T extends RankingVideo>(
  videos: readonly T[],
  configuration: unknown,
  referenceTimestamp: Date | string | number,
): RankingExecution<T> {
  const config = validateRankingConfig(configuration);
  const referenceMs = referenceTimestamp instanceof Date
    ? referenceTimestamp.getTime()
    : typeof referenceTimestamp === "number" ? referenceTimestamp : Date.parse(referenceTimestamp);
  if (!Number.isFinite(referenceMs) || !Number.isFinite(new Date(referenceMs).getTime())) throw new Error("Ranking reference timestamp must be a valid date.");

  const prepared: PreparedVideo<T>[] = [];
  const excludedVideos: ExcludedRankingVideo<T>[] = [];
  for (const video of videos) {
    const result = prepareVideo(video, referenceMs, config);
    if ("reason" in result) excludedVideos.push(result);
    else prepared.push(result);
  }

  const benchmarkEligible = prepared;
  const engagementBenchmark = calculateBenchmark(benchmarkEligible.flatMap((video) =>
    video.engagementRate === null ? [] : [video.engagementRate],
  ));
  const velocityBenchmark = calculateBenchmark(benchmarkEligible.flatMap((video) =>
    video.viewVelocity === null ? [] : [video.viewVelocity],
  ));

  const results = prepared.map((video, index) => {
    const engagementScore = video.engagementState === "valid"
      ? saturatingScore(video.engagementRate, engagementBenchmark)
      : null;
    const popularityScore = video.viewVelocityState === "valid"
      ? saturatingScore(video.viewVelocity, velocityBenchmark)
      : null;
    const engagementMetricWeight = config.engagementWeight;
    const popularityMetricWeight = 1 - config.engagementWeight;
    const availableWeightedMetrics = [
      { value: engagementScore, weight: engagementMetricWeight },
      { value: popularityScore, weight: popularityMetricWeight },
    ].filter((metric): metric is { value: number; weight: number } => metric.value !== null && metric.weight > 0);
    const totalWeight = availableWeightedMetrics.reduce((total, metric) => total + metric.weight, 0);
    const baseScore = totalWeight > 0
      ? availableWeightedMetrics.reduce((total, metric) => total + metric.value * metric.weight, 0) / totalWeight
      : 0;
    const baseScoreReason = totalWeight > 0 ? null : "No positively weighted metrics are available for this video.";
    const recencyMultiplier = calculateRecencyMultiplier(video.ageDays, config);
    const score: VideoScoreBreakdown = {
      ageHours: video.ageHours,
      ageDays: video.ageDays,
      engagementRate: video.engagementRate,
      engagementScore,
      viewVelocity: video.viewVelocity,
      popularityScore,
      recencyMultiplier,
      baseScore,
      finalScore: baseScore * recencyMultiplier,
      metricAvailability: {
        engagement: engagementScore === null ? "unavailable" : "available",
        popularity: popularityScore === null ? "unavailable" : "available",
      },
      validation: {
        viewCount: video.viewCount.state,
        likeCount: video.likeCount.state,
        commentCount: video.commentCount.state,
        engagementRate: video.engagementState,
        viewVelocity: video.viewVelocityState,
        issues: video.issues,
      },
      baseScoreReason,
    };
    return { video: video.video, score, publishedAtMs: video.publishedAtMs, id: video.id, index };
  });

  results.sort((a, b) =>
    b.score.finalScore - a.score.finalScore ||
    b.publishedAtMs - a.publishedAtMs ||
    a.id.localeCompare(b.id) ||
    a.index - b.index,
  );

  return {
    results: results.map(({ video, score }) => ({ video, score })),
    excludedVideos,
    metadata: {
      referenceTimestamp: new Date(referenceMs).toISOString(),
      configuration: config,
      engagementBenchmark: engagementBenchmark.value,
      velocityBenchmark: velocityBenchmark.value,
      rankedVideoCount: prepared.length,
      excludedVideoCount: excludedVideos.length,
      benchmarkEligibleVideoCount: benchmarkEligible.length,
      validEngagementObservationCount: engagementBenchmark.validObservationCount,
      engagementBenchmarkObservationCount: engagementBenchmark.benchmarkObservationCount,
      engagementPositiveOnlyFallback: engagementBenchmark.positiveOnlyFallback,
      validVelocityObservationCount: velocityBenchmark.validObservationCount,
      velocityBenchmarkObservationCount: velocityBenchmark.benchmarkObservationCount,
      velocityPositiveOnlyFallback: velocityBenchmark.positiveOnlyFallback,
    },
  };
}
