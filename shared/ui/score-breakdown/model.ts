/**
 * What a score's breakdown draws — one view model for every 0–100 score the
 * app explains the same way (docs/guides/tasks/handoff/scores-frontend-handoff.md):
 * a driver's safety and behavioral scores, a truck's health, the unit score
 * (beta) and the pre-hire hiring score. Each score's entity maps its own read
 * onto it; `ScoreBreakdown` and `ScorePill` draw it.
 */

/** The backend's band: green 85+, amber 70–84, red under 70. Read from `band`, never computed. */
export type ScoreBand = "green" | "amber" | "red";

/** One source the score is built from — its own score and its share of the total now. */
export interface ScoreBreakdownSource {
  key: string;
  label: string;
  /** Whether the source had data. A source without it shares its weight out and reads "No data yet". */
  used: boolean;
  /** Its share of the total now, 0–100 (`weight_used`); null for a source with no data. */
  weight: number | null;
  /** The source's own score, 0–100; null without data. */
  score: number | null;
  /** Overall points the source costs right now (`lost`); null when the read doesn't say. */
  lost: number | null;
  /** One line under the name: why there is no data, a longer look-back, how old the score is. */
  detail: string | null;
}

/** Something that pulls the score down. */
export interface ScoreBreakdownItem {
  id: string;
  /** What happened, ready to read ("Late to the shipper, Oct 2"). */
  text: string;
  /** A quieter second part: the source, a date, a count ("Repairs · open 12 days"). */
  meta: string | null;
  /** Overall points it costs, negative (-5.6); null when the read gives none. */
  points: number | null;
  /** Where the row opens (an app-relative or already scoped href); null for no link. */
  href: string | null;
}

/** One step of "if nothing new happens": the change in score, not the future score. */
export interface ScoreBreakdownProjection {
  days: number;
  /** The change in points (3, -5). */
  change: number;
  /** "+3 in 30 days". */
  text: string;
}

export interface ScoreBreakdownHistoryPoint {
  /** `yyyy-mm-dd`. */
  asOf: string;
  score: number | null;
  band: ScoreBand | null;
}

export interface ScoreBreakdownView {
  /** "Safety score", "Truck health". */
  title: string;
  /** A tag beside the title ("Beta"). */
  badge: string | null;
  /** 0–100; null when there isn't enough evidence — never 0. */
  score: number | null;
  band: ScoreBand | null;
  /** The band in a word beside the score ("Good", "Watch", "At risk"). */
  rating: string | null;
  /** A short flag next to the score ("Partial"), with its explanation in `scoreNoteDetail`. */
  scoreNote: string | null;
  scoreNoteDetail: string | null;
  /** What the head reads while `score` is null ("--", "Hiring score pending"). */
  pendingLabel: string;
  /** Why there is no score (or a caveat on it). */
  reason: string | null;
  /** A quiet line under the title ("Updated today, 6:00 AM"). */
  subtitle: string | null;
  sources: ScoreBreakdownSource[];
  pullingDown: ScoreBreakdownItem[];
  /** Lines under "Pulling it down" for what this user can't see ("2 more at another company"). */
  pullingDownHidden: string[];
  projection: ScoreBreakdownProjection[];
  history: ScoreBreakdownHistoryPoint[];
  /** Closing notes under a dashed rule. */
  notes: string[];
}
