/**
 * What the score pill and its hover card (Figma 5562:81896 / 5562:82538)
 * draw — one view model for both scores the pill shows:
 *
 * - `hiring`: the candidate page before hire, the case's hiring score from the
 *   screening board (`features/hr-candidates/lib/candidate-score.ts` maps it);
 * - `safety`: a driver's safety score (`GET /drivers/{uuid}/safety-score` →
 *   `DriverSafetyScoreRead`, mapped by `../lib/safety-score-view.ts`) — the
 *   candidate page after hire and the driver page header.
 */

import type { ScoreBand, ScoreBreakdownHistoryPoint } from "@/shared/ui/score-breakdown";

export type ScoreMode = "hiring" | "safety";

/** One source the score is built from — its own score and its share of the total. */
export interface ScoreSource {
  /** `driving` | `inspections` | `mvr` | `psp`. */
  key: string;
  /** "MVR", "Driving". */
  label: string;
  /** Share of the total, 0–1 (0.6 = "weight 60%") — after a dropped source's weight is shared out. */
  weight: number;
  /** The source's own score, 0–100; null while it has no data. */
  score: number | null;
  /** A sentence on what the source saw — a line under its name. */
  detail: string | null;
  /** Overall points the source costs right now (`lost`); absent for the hiring score. */
  lost?: number | null;
}

/** Something that pulled the score down, in points of the overall score. */
export interface ScoreDeduction {
  id: string;
  /** "Speeding over 10 mph, Oct 2". */
  summary: string;
  /** "MVR", "Driving". */
  sourceLabel: string;
  /** Overall-score points it costs, negative (-5.6). */
  points: number;
}

/** A source the score is still waiting on (hiring score: a check without a reviewed score). */
export interface ScoreMissing {
  key: string;
  label: string;
  /** The check's state ("Ordered", "Blocked") — null when nothing has been done on it. */
  status: string | null;
}

export interface ScoreView {
  mode: ScoreMode;
  /** The backend's band (safety); absent for the hiring score, which has none. */
  band?: ScoreBand | null;
  /** "Hiring score" | "Safety score". */
  title: string;
  /** 0–100 — the pill's percent; null while there is no score yet. */
  score: number | null;
  /** "Passes" / "Below pass mark" (hiring), "Good" / "Watch" / "At risk" (safety). */
  rating: string | null;
  /** The quiet pill text while `score` is null ("Hiring score pending", "No score yet"). */
  pendingLabel: string;
  /** Why there is no score (safety `reason`). */
  reason: string | null;
  /** ISO datetime of the last computation (hiring: the newest scored review); null for the safety score, computed on every read. */
  updatedAt: string | null;
  sources: ScoreSource[];
  deductions: ScoreDeduction[];
  missing: ScoreMissing[];
  /** The closing note on how the weights work. */
  note: string;
  /** The last 12 months (safety); absent for the hiring score. */
  history?: ScoreBreakdownHistoryPoint[];
  /** The backend's own notes, under the closing note. */
  notes?: string[];
}
