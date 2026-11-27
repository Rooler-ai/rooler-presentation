import type {
  ScoreBand,
  ScoreBreakdownHistoryPoint,
  ScoreBreakdownProjection,
  ScoreBreakdownSource,
} from "./model";

/**
 * Pure helpers every score's mapper shares (handoff "Rules for every score
 * screen"): a null score stays null, the band is read and never computed,
 * the breakdown uses `weight_used`, a projection is a change.
 */

const BANDS: readonly ScoreBand[] = ["green", "amber", "red"];

/** The backend's `band`, or null for null / anything unknown — never derived from the score. */
export const scoreBandOf = (band: string | null | undefined): ScoreBand | null =>
  BANDS.includes(band as ScoreBand) ? (band as ScoreBand) : null;

/** The band in a word, as the safety score has always read it. */
export const SCORE_BAND_LABEL: Record<ScoreBand, string> = {
  green: "Good",
  amber: "Watch",
  red: "At risk",
};

/** A number, or null (`undefined`, `null`, NaN) — so a missing score never reads as 0. */
export const scoreOrNull = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** One decimal at most, no trailing ".0": 3 → "3", -5.25 → "-5.3". */
const trimmed = (value: number) => String(Math.round(value * 10) / 10);

/** Signed points: 3 → "+3", -5.6 → "-5.6", 0 → "0". */
export const formatSignedPoints = (value: number): string =>
  value > 0 ? `+${trimmed(value)}` : trimmed(value);

/** "+3 in 30 days", "-5 in 90 days", "No change in 60 days". */
export const formatScoreChange = (change: number, days: number): string =>
  Math.round(change * 10) === 0
    ? `No change in ${days} days`
    : `${formatSignedPoints(change)} in ${days} days`;

/**
 * `projection` (`{"30": 3, "60": null, "90": -5}`) → its steps in day order,
 * a null step left out. Each value is the change in score, not the score.
 */
export const scoreProjection = (
  projection: Record<string, number | null | undefined> | null | undefined,
): ScoreBreakdownProjection[] =>
  Object.entries(projection ?? {})
    .map(([key, value]) => ({ days: Number(key), change: scoreOrNull(value) }))
    .filter(
      (step): step is { days: number; change: number } =>
        Number.isFinite(step.days) && step.change !== null,
    )
    .sort((a, b) => a.days - b.days)
    .map(({ days, change }) => ({ days, change, text: formatScoreChange(change, days) }));

/** `history[]` (oldest first) as the sparkline reads it. */
export const scoreHistory = (
  points:
    readonly { as_of: string; score?: number | null; band?: string | null }[] | null | undefined,
): ScoreBreakdownHistoryPoint[] =>
  (points ?? []).map((point) => ({
    asOf: point.as_of,
    score: scoreOrNull(point.score),
    band: scoreBandOf(point.band),
  }));

/** The fields every score's source read shares. */
export interface ScoreSourceRead {
  key: string;
  label: string;
  score?: number | null;
  weight_used: number;
  used: boolean;
  lost?: number | null;
  reason?: string | null;
}

/**
 * A score's sources for the breakdown: those with data by the weight they
 * carry now (`weight_used`, biggest first), then those without, which read
 * "No data yet" (or their `reason`) with no weight. `hide` drops keys that
 * aren't real factors (behavioral `hos`); `detail` adds a line to a source
 * with data (a longer look-back, the score's age).
 */
export const scoreSources = <T extends ScoreSourceRead>(
  sources: readonly T[],
  options: { hide?: readonly string[]; detail?: (source: T) => string | null } = {},
): ScoreBreakdownSource[] => {
  const hide = options.hide ?? [];
  const shown = sources.filter((source) => !hide.includes(source.key));
  const used = shown
    .filter((source) => source.used)
    .sort((a, b) => b.weight_used - a.weight_used)
    .map((source) => ({
      key: source.key,
      label: source.label,
      used: true,
      weight: source.weight_used,
      score: scoreOrNull(source.score),
      lost: scoreOrNull(source.lost),
      detail: options.detail?.(source) ?? null,
    }));
  const unused = shown
    .filter((source) => !source.used)
    .map((source) => ({
      key: source.key,
      label: source.label,
      used: false,
      weight: null,
      score: null,
      lost: null,
      detail: source.reason || "No data yet",
    }));
  return [...used, ...unused];
};

/** The 12-month history's range for its caption: lowest and highest real score; null without one. */
export const scoreHistoryRange = (
  points: readonly ScoreBreakdownHistoryPoint[],
): { min: number; max: number } | null => {
  const scores = points
    .map((point) => point.score)
    .filter((score): score is number => score !== null);
  if (scores.length === 0) return null;
  return { min: Math.min(...scores), max: Math.max(...scores) };
};
