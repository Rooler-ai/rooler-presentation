import { endOfMonth, format, isValid, parse, startOfMonth, subMonths } from "date-fns";

/**
 * The dispatcher detail page reports one calendar month at a time (Figma
 * 3579:64689 — the header picker, and the Gross & Net chart's 1…31 axis). The
 * month rides in the URL as `YYYY-MM`, so the view is shareable and survives a
 * reload, like every other board state here.
 */
export interface DispatcherPeriod {
  /** `YYYY-MM` — the URL form. */
  month: string;
  /** `YYYY-MM-DD`, inclusive — what the gross-board endpoints take. */
  start: string;
  end: string;
  /** "September 2026" — the picker's and captions' wording. */
  label: string;
  /** Days in the month; the per-week figures divide by this. */
  days: number;
}

const MONTH_PARAM = /^\d{4}-(0[1-9]|1[0-2])$/;
const API_DATE = "yyyy-MM-dd";

/** Today's month, the default period. */
export function currentMonth(): string {
  return format(new Date(), "yyyy-MM");
}

/**
 * `?period=` → a month string. Anything malformed (a hand-edited URL, a stale
 * link) falls back to the current month rather than sending the backend a date
 * range it would reject.
 */
export function parseMonthParam(raw: string | null | undefined): string {
  if (!raw || !MONTH_PARAM.test(raw)) return currentMonth();
  const parsed = parse(raw, "yyyy-MM", new Date());
  return isValid(parsed) ? raw : currentMonth();
}

export function periodFromMonth(month: string): DispatcherPeriod {
  const anchor = parse(month, "yyyy-MM", new Date());
  const base = isValid(anchor) ? anchor : new Date();
  const start = startOfMonth(base);
  const end = endOfMonth(base);

  return {
    month: format(start, "yyyy-MM"),
    start: format(start, API_DATE),
    end: format(end, API_DATE),
    label: format(start, "MMMM yyyy"),
    days: end.getDate(),
  };
}

/**
 * Days of the month that have actually happened — the whole month once it is
 * over, the days up to today while it is running, and none at all for a month
 * in the future.
 *
 * The per-week figures divide by this: dividing a half-finished month's gross
 * by its full four-and-a-bit weeks reads as a collapse in performance on the
 * 2nd of every month.
 */
export function elapsedDays(period: DispatcherPeriod, today = new Date()): number {
  const month = format(today, "yyyy-MM");
  if (month === period.month) return today.getDate();
  return period.month < month ? period.days : 0;
}

/** The picker's options: this month first, then the previous ones. */
export function recentMonths(count = 12): { value: string; label: string }[] {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const date = subMonths(now, i);
    return { value: format(date, "yyyy-MM"), label: format(date, "MMMM yyyy") };
  });
}
