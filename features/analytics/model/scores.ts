/**
 * Score analytics (`/analytics/scores/*`, docs/guides/tasks/handoff/scores-frontend-handoff.md):
 * the five operating scores the Scores tab reads. The wire shapes are the
 * generated client's (`ScoreSummary`, `ScoreTrend`, …) and are used as they
 * are; this file holds only the tab's own vocabulary.
 */

/** The `metric=` every score route takes, in the picker's order. */
export const SCORE_METRICS = ["safety", "behavioral", "truck_health", "unit", "hiring"] as const;
export type ScoreMetric = (typeof SCORE_METRICS)[number];

export const SCORE_GRAINS = ["day", "week", "month"] as const;
export type ScoreGrain = (typeof SCORE_GRAINS)[number];

export const SCORE_HORIZONS = [30, 60, 90] as const;
export type ScoreHorizon = (typeof SCORE_HORIZONS)[number];

/** What a metric scores, for "Not enough drivers yet" and the column headers. */
export type ScoreSubject = "drivers" | "trucks" | "hires";

/** The `band` the backend sends (never computed here). */
export type ScoreBand = "green" | "amber" | "red";
