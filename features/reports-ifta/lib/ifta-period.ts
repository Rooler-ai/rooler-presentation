import { endOfQuarter, format, startOfQuarter, subQuarters } from "date-fns";

import { toIsoDate } from "@/shared/lib/format";

export interface IftaPeriod {
  start: Date;
  end: Date;
}

export interface IftaQuarter extends IftaPeriod {
  /** `"2026-Q3"` — stable across renders, the select's value. */
  key: string;
  /** `"Q3 2026"` */
  label: string;
  /** `"Jul 1 – Sep 30"` */
  days: string;
}

const quarterOf = (date: Date): IftaQuarter => {
  const start = startOfQuarter(date);
  const end = endOfQuarter(date);
  const quarter = Math.floor(start.getMonth() / 3) + 1;
  return {
    key: `${start.getFullYear()}-Q${quarter}`,
    label: `Q${quarter} ${start.getFullYear()}`,
    days: `${format(start, "MMM d")} – ${format(end, "MMM d")}`,
    start,
    end,
  };
};

/**
 * IFTA is filed per calendar quarter, so the period picker leads with the
 * quarters: the last `count` of them, newest first, the running one included
 * (a carrier checks its purchases before the quarter closes).
 */
export const iftaQuarters = (now: Date = new Date(), count = 8): IftaQuarter[] =>
  Array.from({ length: count }, (_, i) => quarterOf(subQuarters(now, i)));

/** The quarter a filing is due for — the last one that has ended. */
export const lastCompleteQuarter = (now: Date = new Date()): IftaQuarter =>
  quarterOf(subQuarters(now, 1));

/** The quarter `range` is exactly, or `null` for a custom range. */
export const quarterOfRange = (range: IftaPeriod, now: Date = new Date()): IftaQuarter | null =>
  iftaQuarters(now, 12).find(
    (q) =>
      toIsoDate(q.start) === toIsoDate(range.start) && toIsoDate(q.end) === toIsoDate(range.end),
  ) ?? null;
