import type { DriverBehavioralScoreRead, PullingItem } from "@/shared/api/generated/models";
import {
  SCORE_BAND_LABEL,
  scoreBandOf,
  scoreHistory,
  scoreOrNull,
  scoreProjection,
  scoreSources,
  type ScoreBreakdownItem,
  type ScoreBreakdownView,
} from "@/shared/ui/score-breakdown";

/**
 * Pure mapping of `GET /drivers/{uuid}/behavioral-score`
 * (`DriverBehavioralScoreRead`, docs/guides/tasks/handoff/scores-frontend-handoff.md)
 * onto the shared breakdown.
 */

/** `hos` has weight 0 and never has data (HOS isn't scored yet): never shown as a factor. */
export const BEHAVIORAL_HIDDEN_SOURCES = ["hos"] as const;

/** The `pulling_down` groups, in the order the sources weigh. */
const PULLING_KEYS = ["on_time", "pti", "communication", "easy_to_work_with"] as const;

/** Short names when a source isn't in `sources[]` (it always should be). */
const FALLBACK_LABEL: Record<(typeof PULLING_KEYS)[number], string> = {
  on_time: "On-time",
  pti: "PTIs",
  communication: "Communication",
  easy_to_work_with: "Easy to work with",
};

/** Said under the sources: the reviews part needs two people. */
export const EASY_TO_WORK_WITH_NOTE =
  "“Easy to work with” counts once at least 2 different people have reviewed the driver.";

/** A widened source looked further back to find enough data. */
const widenedLine = (windowDays: number | null | undefined) =>
  `Looked back ${windowDays ?? 180} days to find enough data`;

const byWorstFirst = (a: ScoreBreakdownItem, b: ScoreBreakdownItem) =>
  (a.points ?? 0) - (b.points ?? 0);

/**
 * The behavioral score as the breakdown draws it: `--` with the backend's
 * reason while `score` is null, the band read from `band`, the sources with
 * data by `weight_used` (a widened one says it looked back further), those
 * without as "No data yet", never `hos`; "Pulling it down" with each item's
 * ready `text` and its points, worst first; the 30/60/90 projection as
 * changes; the 12-month history.
 */
export function behavioralScoreView(read: DriverBehavioralScoreRead): ScoreBreakdownView {
  const score = scoreOrNull(read.score);
  const band = score === null ? null : scoreBandOf(read.band);
  const labelOf = (key: (typeof PULLING_KEYS)[number]) =>
    read.sources.find((source) => source.key === key)?.label ?? FALLBACK_LABEL[key];

  const pullingDown = PULLING_KEYS.flatMap((key) =>
    (read.pulling_down[key] ?? []).map((item: PullingItem, index): ScoreBreakdownItem => ({
      id: item.uuid ? `${key}-${item.uuid}` : `${key}-${index}`,
      text: item.text,
      meta: labelOf(key),
      points: scoreOrNull(item.score_points),
      href: null,
    })),
  )
    .filter((item) => item.points !== 0)
    .sort(byWorstFirst);

  return {
    title: "Behavioral score",
    badge: null,
    score,
    band,
    rating: band ? SCORE_BAND_LABEL[band] : null,
    scoreNote: null,
    scoreNoteDetail: null,
    pendingLabel: "--",
    reason: read.reason ?? null,
    subtitle: "On-time, PTIs, communication and reviews",
    sources: scoreSources(read.sources, {
      hide: BEHAVIORAL_HIDDEN_SOURCES,
      detail: (source) => (source.widened ? widenedLine(source.window_days) : null),
    }),
    pullingDown,
    pullingDownHidden: [],
    projection: scoreProjection(read.projection),
    history: scoreHistory(read.history),
    notes: [
      "Weights are set for the company. A source with no data yet has its weight shared across the others.",
    ],
  };
}
