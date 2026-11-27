export interface TimeInStage {
  /** "New today" · "1 day in stage" · "4 days in stage · over the 3-day limit". */
  text: string;
  /** The candidate has sat in the stage longer than its time limit. */
  over: boolean;
}

const dayCount = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

/**
 * The table's "In stage" line (Figma 6951:86693) from the server's numbers
 * (BAC-524): whole days in the current stage, and whether the stage's time
 * limit is passed — the server's rule (more than limit × 24h), the same one
 * the KPI and the kanban count, so the screen never disagrees with itself.
 * `null` without an entry time (the cell shows its muted dash).
 */
export const timeInStage = (
  daysInStage: number | null | undefined,
  overTimeLimit: boolean,
  stageTimeLimitDays: number | null | undefined,
): TimeInStage | null => {
  if (daysInStage == null) return null;
  if (overTimeLimit) {
    const limit = stageTimeLimitDays != null ? `the ${stageTimeLimitDays}-day limit` : "the limit";
    return { text: `${dayCount(daysInStage)} in stage · over ${limit}`, over: true };
  }
  if (daysInStage <= 0) return { text: "New today", over: false };
  return { text: `${dayCount(daysInStage)} in stage`, over: false };
};
