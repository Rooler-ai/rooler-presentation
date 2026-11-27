import type { DriverSafetyScoreRead, PullingDown } from "@/shared/api/generated/models";

import {
  formatScoreDate,
  scoreBandOf,
  scoreHistory,
  scoreOrNull,
} from "@/shared/ui/score-breakdown";

import type { ScoreDeduction, ScoreView } from "../model/score-view";
import { capitalize } from "@/shared/lib/format";

/**
 * Pure mapping of `GET /drivers/{uuid}/safety-score` (`DriverSafetyScoreRead`,
 * docs/guides/hr/14-driver-safety-score.md) onto the pill's view model.
 */

/** "2024-07" → "Jul 2024"; "2026-06-18" → "Jun 18, 2026" (shared with every score's breakdown). */
export { formatScoreDate };

const withDate = (summary: string, date: string | null | undefined) => {
  const when = formatScoreDate(date);
  return when ? `${summary}, ${when}` : summary;
};

const byWorstFirst = (a: ScoreDeduction, b: ScoreDeduction) => a.points - b.points;

/** "good" → "Good", "at risk" → "At risk". */
const capitalizeOrNull = (word: string | null | undefined) => (word ? capitalize(word) : null);

const pullingDownOf = (
  pulling: PullingDown,
  labelOf: (key: string) => string,
): ScoreDeduction[] => [
  ...(pulling.driving ?? []).map((event, index) => ({
    id: event.event_uuid ?? `driving-${index}`,
    summary: withDate(event.label, event.occurred_at),
    sourceLabel: labelOf("driving"),
    points: event.score_points,
  })),
  ...(pulling.inspections ?? []).map((inspection, index) => ({
    id: inspection.inspection_uuid ?? `inspections-${index}`,
    summary: withDate("Inspection", inspection.inspection_date),
    sourceLabel: labelOf("inspections"),
    points: inspection.score_points,
  })),
  ...(["mvr", "psp"] as const).flatMap((key) =>
    (pulling[key] ?? []).map((loss, index) => ({
      id: `${key}-${index}`,
      summary: withDate(loss.label || "Deduction", loss.date),
      sourceLabel: labelOf(key),
      points: loss.score_points,
    })),
  ),
];

/** Short source names for the "Pulling it down" rows ("… • Driving"). */
const SAFETY_SOURCE_SHORT: Record<string, string> = {
  driving: "Driving",
  inspections: "Inspections",
  mvr: "MVR",
  psp: "PSP",
};

/**
 * A driver's safety score as the pill and its card draw it. Only the sources in use are listed, with
 * the weight they carry now (`weight_used`, a source with no data shares its
 * weight out); a null `score` reads "No score yet" with the backend's `reason`.
 */
export function driverSafetyScoreView(read: DriverSafetyScoreRead): ScoreView {
  const score = typeof read.score === "number" ? read.score : null;
  const labelOf = (key: string) =>
    SAFETY_SOURCE_SHORT[key] ?? read.sources.find((source) => source.key === key)?.label ?? key;

  return {
    mode: "safety",
    title: "Safety score",
    score,
    band: score === null ? null : scoreBandOf(read.band),
    rating: score === null ? null : capitalizeOrNull(read.band_word),
    pendingLabel: "No score yet",
    reason: score === null ? (read.reason ?? null) : null,
    // `as_of` is a date and the score is computed on every read — no "Updated" line.
    updatedAt: null,
    sources: read.sources
      .filter((source) => source.used)
      .map((source) => ({
        key: source.key,
        label: source.label,
        weight: source.weight_used / 100,
        score: typeof source.score === "number" ? source.score : null,
        detail: source.data_as_of ? `Data from ${formatScoreDate(source.data_as_of)}` : null,
        lost: scoreOrNull(source.lost),
      })),
    deductions: pullingDownOf(read.pulling_down, labelOf)
      .filter((deduction) => deduction.points !== 0)
      .sort(byWorstFirst),
    missing: [],
    note: "Weights are set for the company. A source with no data yet has its weight shared across the others.",
    history: scoreHistory(read.history),
    notes: read.notes ?? [],
  };
}
