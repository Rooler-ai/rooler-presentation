import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useFeature } from "@/shared/feature-access";
import { usePermissions } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import {
  getScoreForecast,
  getScoreMovers,
  getScoreNarrative,
  getScoreSummary,
  getScoreTrend,
  scoreAnalyticsKeys,
} from "../api/scores-analytics";
import { availableScoreMetrics, narrativeRefetchInterval } from "../lib/scores";
import type { AnalyticsPeriod } from "../model/types";
import type { ScoreGrain, ScoreHorizon, ScoreMetric } from "../model/scores";
import { getAnalyticsRange } from "./use-analytics";
import { widenTrendRange } from "./use-overview-trends";

/** The backend's own trend default; a shorter picked period is widened to it. */
const MIN_SCORE_TREND_DAYS = 180;

/** Forecasts, movers and the narrative move once a night: no need to refetch within the hour. */
const NIGHTLY_STALE_MS = 30 * 60 * 1000;

export interface ScoreMetricAccess {
  /** auth/me (or the unit feature) has not resolved yet. */
  isLoading: boolean;
  metrics: ScoreMetric[];
  /** The raw grant list, for the movers check; `[]` while loading. */
  granted: readonly string[];
}

/** The metrics this user may read under the current selection (permissions + the `unit-score` feature). */
export function useScoreMetricAccess(): ScoreMetricAccess {
  const permissions = usePermissions();
  const unitEnabled = useFeature("unit-score");
  return useMemo(() => {
    if (!permissions) return { isLoading: true, metrics: [], granted: [] };
    return {
      isLoading: false,
      metrics: availableScoreMetrics(permissions, unitEnabled),
      granted: permissions,
    };
  }, [permissions, unitEnabled]);
}

/** The latest day of the picked period: the mean, n of total, coverage, bands and the 30-day change. */
export function useScoreSummaryQuery(metric: ScoreMetric, period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  return useQuery({
    queryKey: scoreAnalyticsKeys.summary(scopeKey, metric, rangeStart, rangeEnd),
    queryFn: () => getScoreSummary(metric, rangeStart, rangeEnd),
    enabled: Boolean(scopeKey),
  });
}

/** The trend over the picked period, widened to 180 days so a week still draws a line. */
export function useScoreTrendQuery(
  metric: ScoreMetric,
  grain: ScoreGrain,
  period: AnalyticsPeriod,
) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = widenTrendRange(getAnalyticsRange(period), MIN_SCORE_TREND_DAYS);
  const effectiveGrain: ScoreGrain = metric === "hiring" ? "month" : grain;
  return useQuery({
    queryKey: scoreAnalyticsKeys.trend(scopeKey, metric, effectiveGrain, rangeStart, rangeEnd),
    queryFn: () => getScoreTrend(metric, effectiveGrain, rangeStart, rangeEnd),
    enabled: Boolean(scopeKey),
  });
}

/** The forecast from today; independent of the picked period. */
export function useScoreForecastQuery(metric: ScoreMetric, horizon: ScoreHorizon) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: scoreAnalyticsKeys.forecast(scopeKey, metric, horizon),
    queryFn: () => getScoreForecast(metric, horizon),
    enabled: Boolean(scopeKey),
    staleTime: NIGHTLY_STALE_MS,
  });
}

export const SCORE_MOVERS_LIMIT = 10;

/** The biggest changes over the last 30 days; `enabled` is the movers permission check. */
export function useScoreMoversQuery(metric: ScoreMetric, enabled: boolean) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: scoreAnalyticsKeys.movers(scopeKey, metric, SCORE_MOVERS_LIMIT),
    queryFn: () => getScoreMovers(metric, SCORE_MOVERS_LIMIT),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: NIGHTLY_STALE_MS,
  });
}

/**
 * The written summary. Each company selection has a daily limit, so it is
 * fetched only once the panel is on screen (`visible`), never on window
 * focus, and kept for the hour; while the answer is `pending` it polls every
 * few seconds up to a cap (`narrativeRefetchInterval`).
 */
export function useScoreNarrativeQuery(
  metric: ScoreMetric,
  horizon: ScoreHorizon,
  visible: boolean,
) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const queryKey = scoreAnalyticsKeys.narrative(scopeKey, metric, horizon);
  const query = useQuery({
    queryKey,
    queryFn: () => getScoreNarrative(metric, horizon),
    enabled: Boolean(scopeKey) && visible,
    // A text that never left `pending` is asked for again on the next visit.
    staleTime: (query) => (query.state.data?.status === "pending" ? 0 : NIGHTLY_STALE_MS),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // The first answer is update 1; each poll after it adds one.
    refetchInterval: (query) =>
      narrativeRefetchInterval(
        query.state.data?.status,
        Math.max(0, query.state.dataUpdateCount - 1),
      ),
  });
  // Read on every render the query causes, so it is current whenever `data` is.
  const updates = queryClient.getQueryState(queryKey)?.dataUpdateCount ?? 0;
  return { query, pollsSoFar: Math.max(0, updates - 1) };
}
