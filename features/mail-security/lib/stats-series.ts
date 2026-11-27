import type {
  MailSecurityStatsCounts,
  MailSecurityStatsVector,
  MailSecurityStatsWeek,
} from "@/shared/api/generated/models";

import {
  MAIL_SECURITY_FLAGGED_LEVELS,
  type MailSecurityFlaggedLevel,
} from "@/entities/mail-security/model/levels";
import { mailSecurityCategoryLabel } from "@/entities/mail-security/model/labels";

/** `counts.by_level[level]`, 0 when the backend left the level out. */
export const levelCount = (
  counts: MailSecurityStatsCounts | null | undefined,
  level: string,
): number => counts?.by_level?.[level] ?? 0;

/** One bar of the 12-week chart: the week and its flagged messages per level. */
export type WeeklyLevelPoint = {
  weekStart: string;
  flagged: number;
} & Record<MailSecurityFlaggedLevel, number>;

/**
 * `stats.weeks` as chart points, oldest first (the backend already orders and
 * zero-fills them; sorting again keeps the chart honest if it ever doesn't),
 * a missing level reading 0.
 */
export function weeklyLevelSeries(
  weeks: readonly MailSecurityStatsWeek[] | null | undefined,
): WeeklyLevelPoint[] {
  return [...(weeks ?? [])]
    .sort((a, b) => a.week_start.localeCompare(b.week_start))
    .map((week) => {
      const levels = Object.fromEntries(
        MAIL_SECURITY_FLAGGED_LEVELS.map((level) => [level, levelCount(week.counts, level)]),
      ) as Record<MailSecurityFlaggedLevel, number>;
      return { weekStart: week.week_start, flagged: week.counts?.flagged ?? 0, ...levels };
    });
}

/** A 0–1 share as a whole percent ("31%"). */
export const formatShare = (share: number): string => `${Math.round(share * 100)}%`;

/** How a vector's share moved against last week, compared on the rounded percents. */
export type VectorTrend = {
  label: string;
  /** Whole percents: this week and last. */
  now: number;
  before: number;
  direction: "up" | "down" | "steady";
};

/**
 * One `top_vectors` row for the page: its name and its share now and last week
 * as whole percents — so 30.2% → 30.4% reads as steady, not "up from 30% to 30%".
 */
export function vectorTrend(vector: MailSecurityStatsVector): VectorTrend {
  const now = Math.round(vector.share * 100);
  const before = Math.round(vector.prev_share * 100);
  return {
    label: mailSecurityCategoryLabel(vector.vector),
    now,
    before,
    direction: now === before ? "steady" : now > before ? "up" : "down",
  };
}
