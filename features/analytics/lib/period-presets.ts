import { endOfMonth, endOfWeek, startOfMonth, startOfWeek, subMonths, subWeeks } from "date-fns";

import type { AnalyticsPeriod } from "../model/types";

const WEEK = { weekStartsOn: 1 } as const;

export interface PeriodPreset {
  label: string;
  range: () => AnalyticsPeriod;
}

/**
 * The picker's quick ranges, anchored to "now". Week presets start Monday to
 * match the reporting week; multi-week presets are contiguous windows ending
 * this week.
 */
export const PERIOD_PRESETS: PeriodPreset[] = [
  {
    label: "This week",
    range: () => ({ start: startOfWeek(new Date(), WEEK), end: endOfWeek(new Date(), WEEK) }),
  },
  {
    label: "Last week",
    range: () => {
      const d = subWeeks(new Date(), 1);
      return { start: startOfWeek(d, WEEK), end: endOfWeek(d, WEEK) };
    },
  },
  {
    label: "Last 2 weeks",
    range: () => ({
      start: startOfWeek(subWeeks(new Date(), 1), WEEK),
      end: endOfWeek(new Date(), WEEK),
    }),
  },
  {
    label: "Last 3 weeks",
    range: () => ({
      start: startOfWeek(subWeeks(new Date(), 2), WEEK),
      end: endOfWeek(new Date(), WEEK),
    }),
  },
  {
    label: "This month",
    range: () => ({ start: startOfMonth(new Date()), end: endOfMonth(new Date()) }),
  },
  {
    label: "Last month",
    range: () => {
      const d = subMonths(new Date(), 1);
      return { start: startOfMonth(d), end: endOfMonth(d) };
    },
  },
];

/** The period with no `?from=`/`?to=` in the URL — this calendar week (the "This week" preset). */
export const defaultAnalyticsPeriod = (): AnalyticsPeriod => PERIOD_PRESETS[0]!.range();
