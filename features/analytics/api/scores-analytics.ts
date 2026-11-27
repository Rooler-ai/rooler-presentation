/**
 * Score analytics requests (`/analytics/scores/*`). Thin over the generated
 * client: the responses are used as they come — every null in them means
 * "not enough evidence" and must reach the widgets as null, never 0.
 */
import {
  analyticsScoreForecast,
  analyticsScoreMovers,
  analyticsScoreNarrative,
  analyticsScoreSummary,
  analyticsScoreTrend,
} from "@/shared/api/generated/analytics/analytics";
import type {
  ScoreForecast,
  ScoreMovers,
  ScoreNarrative,
  ScoreSummary,
  ScoreTrend,
} from "@/shared/api/generated/models";
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { ScoreGrain, ScoreHorizon, ScoreMetric } from "../model/scores";

const base = createQueryKeys("analytics");

/** Keys of the Scores tab — under the analytics root, so a scope change drops them with the rest. */
export const scoreAnalyticsKeys = {
  summary: (scope: QueryScope, metric: ScoreMetric, from: string, to: string) =>
    base.sub(scope, "scores-summary", metric, from, to),
  trend: (scope: QueryScope, metric: ScoreMetric, grain: ScoreGrain, from: string, to: string) =>
    base.sub(scope, "scores-trend", metric, grain, from, to),
  forecast: (scope: QueryScope, metric: ScoreMetric, horizon: ScoreHorizon) =>
    base.sub(scope, "scores-forecast", metric, horizon),
  movers: (scope: QueryScope, metric: ScoreMetric, limit: number) =>
    base.sub(scope, "scores-movers", metric, limit),
  narrative: (scope: QueryScope, metric: ScoreMetric, horizon: ScoreHorizon) =>
    base.sub(scope, "scores-narrative", metric, horizon),
};

export const getScoreSummary = (
  metric: ScoreMetric,
  from: string,
  to: string,
): Promise<ScoreSummary> => analyticsScoreSummary({ metric, from, to });

export const getScoreTrend = (
  metric: ScoreMetric,
  grain: ScoreGrain,
  from: string,
  to: string,
): Promise<ScoreTrend> =>
  // Hiring is always monthly; the backend ignores another grain, but asking
  // for the one it answers keeps the cache key honest.
  analyticsScoreTrend({ metric, grain: metric === "hiring" ? "month" : grain, from, to });

export const getScoreForecast = (
  metric: ScoreMetric,
  horizon: ScoreHorizon,
): Promise<ScoreForecast> => analyticsScoreForecast({ metric, horizon });

export const getScoreMovers = (metric: ScoreMetric, limit: number): Promise<ScoreMovers> =>
  analyticsScoreMovers({ metric, limit });

export const getScoreNarrative = (
  metric: ScoreMetric,
  horizon: ScoreHorizon,
): Promise<ScoreNarrative> => analyticsScoreNarrative({ metric, horizon });
