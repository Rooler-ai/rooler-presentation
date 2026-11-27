/**
 * Pure rules of the Scores tab (docs/guides/tasks/handoff/scores-frontend-handoff.md,
 * "Analytics: /analytics/scores/*"): who may read which metric, what the
 * forecast card shows for each `status`, how a null mean reads, and when the
 * narrative stops polling. No React, no requests — the hooks and the widgets
 * call these.
 */
import type {
  ScoreForecast,
  ScoreMovers,
  ScoreSummary,
  ScoreTrendPoint,
} from "@/shared/api/generated/models";
import { PERMISSIONS, type Permission } from "@/shared/rbac";

import {
  SCORE_METRICS,
  type ScoreBand,
  type ScoreMetric,
  type ScoreSubject,
} from "../model/scores";

/* ------------------------------ metrics ---------------------------------- */

export const SCORE_METRIC_LABELS: Record<ScoreMetric, string> = {
  safety: "Safety",
  behavioral: "Behavioral",
  truck_health: "Truck health",
  unit: "Unit (beta)",
  hiring: "Hiring",
};

export const SCORE_METRIC_SUBJECT: Record<ScoreMetric, ScoreSubject> = {
  safety: "drivers",
  behavioral: "drivers",
  truck_health: "trucks",
  unit: "trucks",
  hiring: "hires",
};

/** One plain sentence under the picker: what the selected score measures. */
export const SCORE_METRIC_CAPTIONS: Record<ScoreMetric, string> = {
  safety: "How safely your drivers drive: inspections, violations, crashes and claims.",
  behavioral:
    "How reliable your drivers are to work with: on-time stops, inspections before trips, communication and reviews.",
  truck_health:
    "How healthy your trucks are: repairs, maintenance, fault codes, inspection results, defect risk and fuel economy.",
  unit: "Each truck together with its current driver: driver safety, truck health and driver behavior. This score is in beta.",
  hiring:
    "The score your new hires had when they were hired, grouped by the month they were hired.",
};

/**
 * What each metric needs on top of `analytics:read` (the handoff's
 * permission table; the backend's `METRIC_PERMISSIONS`).
 */
export const SCORE_METRIC_PERMISSIONS: Record<ScoreMetric, readonly Permission[]> = {
  safety: [PERMISSIONS.INSPECTION_READ],
  behavioral: [PERMISSIONS.DRIVER_SCORE_READ],
  truck_health: [PERMISSIONS.TRUCK_SCORE_READ],
  unit: [PERMISSIONS.TRUCK_SCORE_READ, PERMISSIONS.DRIVER_SCORE_READ],
  hiring: [PERMISSIONS.HIRING_CASE_READ],
};

/**
 * The movers list names drivers or trucks, so it also needs the entity's read
 * grant. Hiring lists nobody and needs nothing more.
 */
export const SCORE_MOVERS_PERMISSION: Partial<Record<ScoreMetric, Permission>> = {
  safety: PERMISSIONS.DRIVER_READ,
  behavioral: PERMISSIONS.DRIVER_READ,
  truck_health: PERMISSIONS.TRUCK_READ,
  unit: PERMISSIONS.TRUCK_READ,
};

/**
 * The metrics this user may read, in the picker's order. `unitEnabled` is
 * the `unit-score` feature over the WHOLE selection (`useFeature` folds
 * several companies with "on in all of them"); anything but `true` — off or
 * still loading — leaves Unit out.
 */
export function availableScoreMetrics(
  granted: readonly string[],
  unitEnabled: boolean | undefined,
): ScoreMetric[] {
  if (!granted.includes(PERMISSIONS.ANALYTICS_READ)) return [];
  return SCORE_METRICS.filter((metric) => {
    if (metric === "unit" && unitEnabled !== true) return false;
    return SCORE_METRIC_PERMISSIONS[metric].every((permission) => granted.includes(permission));
  });
}

/** Whether this user may see the movers list of `metric` (hiring: always — it only explains itself). */
export function canReadScoreMovers(granted: readonly string[], metric: ScoreMetric): boolean {
  const permission = SCORE_MOVERS_PERMISSION[metric];
  return permission === undefined || granted.includes(permission);
}

/**
 * The metric to show: the URL's when the user may read it, else the first
 * one they may. `null` only when they may read none.
 */
export function resolveScoreMetric(
  param: string | null,
  available: readonly ScoreMetric[],
): ScoreMetric | null {
  const match = available.find((metric) => metric === param);
  return match ?? available[0] ?? null;
}

/* ------------------------------ summary ---------------------------------- */

/** The backend's floor: fewer scored than this returns `mean: null`. */
export const MIN_SCORED_FOR_MEAN = 5;

export type SummaryHeadline =
  /** Before the first nightly run: nothing has been scored at all. */
  | { kind: "empty" }
  /** Some scored, too few for a mean — never shown as 0 or a blank. */
  | { kind: "too-few"; n: number; message: string }
  | { kind: "mean"; mean: number };

/** "Not enough drivers yet" / "trucks" / "hires". */
export function notEnoughMessage(subject: ScoreSubject): string {
  return `Not enough ${subject} yet`;
}

/**
 * How the summary's headline reads. A null mean is never 0: with nobody
 * scored and no as-of day it is the "no data yet" state, otherwise it is
 * "Not enough … yet" with the count so far.
 */
export function summaryHeadline(summary: ScoreSummary, subject: ScoreSubject): SummaryHeadline {
  if (summary.mean != null) return { kind: "mean", mean: summary.mean };
  if (summary.n === 0 && summary.total === 0 && !summary.as_of) return { kind: "empty" };
  return {
    kind: "too-few",
    n: summary.n,
    message: `${notEnoughMessage(subject)}: ${summary.n} scored, ${MIN_SCORED_FOR_MEAN} needed`,
  };
}

/** `coverage` (0–1) as a whole percent; `null` with no rows. */
export function formatCoverage(coverage: number | null | undefined): string | null {
  if (coverage == null || !Number.isFinite(coverage)) return null;
  return `${Math.round(coverage * 100)}%`;
}

/** A score as the tab prints it: one decimal, `--` for null (never 0). */
export function formatScore(score: number | null | undefined): string {
  if (score == null || !Number.isFinite(score)) return "--";
  return score.toFixed(1);
}

/** A change in points, signed: "+2.5", "-1.0", "0.0"; `--` for null. */
export function formatScoreChange(change: number | null | undefined): string {
  if (change == null || !Number.isFinite(change)) return "--";
  const rounded = Math.round(change * 10) / 10;
  if (rounded === 0) return "0.0";
  return `${rounded > 0 ? "+" : "-"}${Math.abs(rounded).toFixed(1)}`;
}

/** The summary's `change` as a stats-card trend (higher scores are better, so up reads green). */
export function scoreChangeTrend(
  change: number | null | undefined,
): { value: string; trend: "up" | "down" | "flat" } | null {
  if (change == null || !Number.isFinite(change)) return null;
  const rounded = Math.round(change * 10) / 10;
  if (rounded === 0) return { value: "0.0 pts", trend: "flat" };
  return { value: `${Math.abs(rounded).toFixed(1)} pts`, trend: rounded > 0 ? "up" : "down" };
}

/** The backend's `band` string narrowed; anything else (and null) is no band. */
export function toScoreBand(band: string | null | undefined): ScoreBand | null {
  return band === "green" || band === "amber" || band === "red" ? band : null;
}

/* ------------------------------- trend ----------------------------------- */

export interface TrendChartPoint {
  period: string;
  /** `null` stays `null`: the chart draws a gap there, never a drop to 0. */
  mean: number | null;
  n: number;
}

/** The trend's points for the chart — null means kept as gaps. */
export function trendChartPoints(points: readonly ScoreTrendPoint[]): TrendChartPoint[] {
  return points.map((point) => ({
    period: point.period,
    mean: point.mean ?? null,
    n: point.n,
  }));
}

/** First and last points that carry a mean — what a per-company "change over the range" reads. */
export function trendRangeChange(points: readonly ScoreTrendPoint[]): {
  latest: ScoreTrendPoint | null;
  change: number | null;
} {
  const withMean = points.filter((point) => point.mean != null);
  const first = withMean[0];
  const latest = withMean[withMean.length - 1] ?? null;
  if (!first || !latest || first === latest) return { latest, change: null };
  return { latest, change: (latest.mean as number) - (first.mean as number) };
}

/** Hiring is always monthly: the grain control is locked to month for it. */
export function isGrainLocked(metric: ScoreMetric): boolean {
  return metric === "hiring";
}

/* ------------------------------ forecast --------------------------------- */

export type ForecastDisplay =
  /** No forecast: nothing to show but `message`. */
  | { kind: "none"; message: string }
  /** Under 3 weeks of history: "If nothing new happens", the value only. */
  | { kind: "rolloff"; value: number }
  /** 3–7 weeks: the value with a wide range, marked as early. */
  | { kind: "limited"; value: number; low: number | null; high: number | null }
  /** 8+ weeks: the value with its 80% range. */
  | { kind: "full"; value: number; low: number | null; high: number | null };

/**
 * The forecast card's display, chosen by `status` exactly as the handoff's
 * table says. A status that should carry a value but has none (no history at
 * all yet) is no forecast, never a 0.
 */
export function forecastDisplay(forecast: ScoreForecast, subject: ScoreSubject): ForecastDisplay {
  const { status, value } = forecast;
  if (status === "insufficient") {
    return {
      kind: "none",
      message: "Not enough months of hires to forecast yet.",
    };
  }
  if (value == null || !Number.isFinite(value)) {
    return {
      kind: "none",
      message:
        subject === "hires"
          ? "Not enough months of hires to forecast yet."
          : "No forecast yet. It appears once scores have been recorded for a while.",
    };
  }
  const low = forecast.low ?? null;
  const high = forecast.high ?? null;
  switch (status) {
    case "rolloff_only":
      return { kind: "rolloff", value };
    case "limited":
      return { kind: "limited", value, low, high };
    case "full":
      return { kind: "full", value, low, high };
    default:
      return { kind: "none", message: "No forecast yet." };
  }
}

/** `direction` in words; `null` for an unknown or missing one. */
export function forecastDirectionLabel(direction: string | null | undefined): string | null {
  switch (direction) {
    case "improving":
      return "Improving";
    case "steady":
      return "Holding steady";
    case "worsening":
      return "Getting worse";
    default:
      return null;
  }
}

/* ------------------------------- movers ---------------------------------- */

export type MoversDisplay =
  /** By design no list (hiring): show the backend's reason. */
  | { kind: "reason"; reason: string }
  /** No scores 30 days apart yet. */
  | { kind: "empty" }
  | { kind: "list" };

export function moversDisplay(movers: ScoreMovers): MoversDisplay {
  if (movers.items.length > 0) return { kind: "list" };
  if (movers.reason) return { kind: "reason", reason: movers.reason };
  return { kind: "empty" };
}

/** Where a mover's name leads: the driver's page or the truck's page (app-relative, for `EntityLink`). */
export function moverHref(metric: ScoreMetric, uuid: string): string | null {
  switch (metric) {
    case "safety":
    case "behavioral":
      return `/hr/drivers/${uuid}`;
    case "truck_health":
    case "unit":
      return `/fleet/trucks/${uuid}`;
    default:
      return null;
  }
}

/* ------------------------------ narrative -------------------------------- */

/** Seconds between narrative polls while it is `pending`. */
export const NARRATIVE_POLL_MS = 4_000;
/** Polls after the first answer before giving up on a `pending` text. */
export const NARRATIVE_MAX_POLLS = 10;

/**
 * The narrative query's `refetchInterval`: poll while the answer is
 * `pending`, stop on `ready` / `unavailable` / an error, and stop after
 * `NARRATIVE_MAX_POLLS` polls so a stuck job does not spend the daily limit.
 */
export function narrativeRefetchInterval(
  status: string | undefined,
  pollsSoFar: number,
): number | false {
  if (status !== "pending") return false;
  if (pollsSoFar >= NARRATIVE_MAX_POLLS) return false;
  return NARRATIVE_POLL_MS;
}

export type NarrativeDisplay =
  | { kind: "hidden" }
  | { kind: "loading" }
  | { kind: "text"; text: string }
  /** Gave up polling while still pending. */
  | { kind: "timed-out" };

/**
 * What the narrative panel shows. `unavailable` (and a ready answer with no
 * text, or a failed request) hides the panel: the page works without it.
 */
export function narrativeDisplay(
  status: string | undefined,
  text: string | null | undefined,
  pollsSoFar: number,
  isError: boolean,
): NarrativeDisplay {
  if (isError) return { kind: "hidden" };
  if (status === undefined) return { kind: "loading" };
  if (status === "ready") return text ? { kind: "text", text } : { kind: "hidden" };
  if (status === "pending") {
    return pollsSoFar >= NARRATIVE_MAX_POLLS ? { kind: "timed-out" } : { kind: "loading" };
  }
  return { kind: "hidden" };
}
