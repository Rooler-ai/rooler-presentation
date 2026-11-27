import { toIsoDate } from "@/shared/lib/format";

/**
 * The latest day a payroll run can be marked paid on, `YYYY-MM-DD`: the
 * earlier of the viewer's own date and the UTC date. The backend refuses a
 * `paid_on` after its UTC "today" (409 "paid on a future day"), so east of UTC
 * just after midnight the local date is one day too far; west of UTC in the
 * evening the UTC date is the viewer's tomorrow. The earlier of the two is
 * never refused and never in the viewer's future.
 */
export const latestPayDay = (now: Date = new Date()): string => {
  const local = toIsoDate(now);
  const utc = now.toISOString().slice(0, 10);
  return local < utc ? local : utc;
};
