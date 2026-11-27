/**
 * One score explained, the same way for every 0–100 score (safety,
 * behavioral, truck health, unit, hiring): the view model, the mappers'
 * shared helpers, the breakdown and the header pill with its hover card.
 * Each score's entity maps its read onto `ScoreBreakdownView`.
 */
export type {
  ScoreBand,
  ScoreBreakdownHistoryPoint,
  ScoreBreakdownItem,
  ScoreBreakdownProjection,
  ScoreBreakdownSource,
  ScoreBreakdownView,
} from "./model";
export {
  SCORE_BAND_LABEL,
  formatScoreChange,
  formatSignedPoints,
  scoreBandOf,
  scoreHistory,
  scoreHistoryRange,
  scoreOrNull,
  scoreProjection,
  scoreSources,
  type ScoreSourceRead,
} from "./lib";
export { formatScoreDate } from "./format";
export {
  SCORE_BAND_TEXT,
  ScoreBreakdown,
  ScoreUnavailable,
  type ScoreBreakdownProps,
} from "./score-breakdown";
export { ScoreHistorySparkline } from "./score-history-sparkline";
export {
  ScoreCardTabs,
  ScorePill,
  ScorePillSkeleton,
  type ScoreCardTab,
  type ScorePillProps,
  type ScorePillSecondary,
} from "./score-pill";
