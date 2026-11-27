import type { UnitScoreRead } from "@/shared/api/generated/models";
import {
  SCORE_BAND_LABEL,
  scoreBandOf,
  scoreHistory,
  scoreOrNull,
  scoreProjection,
  scoreSources,
  type ScoreBreakdownView,
} from "@/shared/ui/score-breakdown";

/**
 * Pure mapping of `GET /units/{truck_uuid}/score` (`UnitScoreRead`, beta,
 * docs/guides/tasks/handoff/scores-frontend-handoff.md) onto the shared
 * breakdown. `components` is never read.
 */

/** The one `reason` that is a code, not display text. */
export const UNIT_NO_DRIVER_REASON = "no_driver";

/** What we say for `no_driver` (or `driver_uuid: null` with no score). */
export const UNIT_NO_DRIVER_TEXT =
  "No driver on this truck right now, or the driver is at a company you can’t see.";

export const UNIT_PARTIAL_DETAIL =
  "One of the driver’s scores is missing, so its weight is shared across the others.";

/** "Today's score", "Score from yesterday", "Score from 3 days ago". */
export const unitSourceAge = (ageDays: number | null | undefined): string | null => {
  if (typeof ageDays !== "number" || !Number.isFinite(ageDays)) return null;
  if (ageDays <= 0) return "Today’s score";
  if (ageDays === 1) return "Score from yesterday";
  return `Score from ${ageDays} days ago`;
};

/** The reason in our words: `no_driver` is a code; anything else is the backend's text. */
export const unitReason = (read: Pick<UnitScoreRead, "reason" | "driver_uuid" | "score">) => {
  if (read.reason === UNIT_NO_DRIVER_REASON) return UNIT_NO_DRIVER_TEXT;
  if (read.reason) return read.reason;
  return read.driver_uuid == null && scoreOrNull(read.score) === null ? UNIT_NO_DRIVER_TEXT : null;
};

/**
 * The unit score (truck + its current driver) as the breakdown draws it,
 * marked "Beta": `--` with the reason while `score` is null (`no_driver`
 * mapped to our text), "Partial" by the score when a driver score was
 * missing, its three sources by `weight_used` with how old each stored score
 * is, what costs points, the projection as changes, 12 months and `notes[]`
 * (the first says it is a beta).
 */
export function unitScoreView(read: UnitScoreRead): ScoreBreakdownView {
  const score = scoreOrNull(read.score);
  const band = score === null ? null : scoreBandOf(read.band);

  return {
    title: "Unit score",
    badge: "Beta",
    score,
    band,
    rating: band ? SCORE_BAND_LABEL[band] : null,
    scoreNote: read.partial && score !== null ? "Partial" : null,
    scoreNoteDetail: read.partial && score !== null ? UNIT_PARTIAL_DETAIL : null,
    pendingLabel: "--",
    reason: unitReason(read),
    subtitle: "The truck with its current driver",
    sources: scoreSources(read.sources, { detail: (source) => unitSourceAge(source.age_days) }),
    pullingDown: (read.pulling_down ?? [])
      .filter((entry) => (scoreOrNull(entry.lost) ?? 0) > 0)
      .sort((a, b) => b.lost - a.lost)
      .map((entry) => {
        const sourceScore = scoreOrNull(entry.score);
        return {
          id: entry.key,
          text: entry.label,
          meta: sourceScore === null ? null : `score ${Math.round(sourceScore)}`,
          points: -entry.lost,
          href: null,
        };
      }),
    pullingDownHidden: [],
    projection: scoreProjection(read.projection),
    history: scoreHistory(read.history),
    notes: read.notes ?? [],
  };
}
