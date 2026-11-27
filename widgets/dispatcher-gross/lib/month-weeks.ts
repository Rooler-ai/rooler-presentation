import { addDays, endOfWeek, format, isBefore, parseISO, startOfWeek } from "date-fns";

/** The reporting week starts Monday, as everywhere else on the gross board. */
const WEEK = { weekStartsOn: 1 } as const;
const API_DATE = "yyyy-MM-dd";

export interface BoardWeek {
  /** The Monday, `YYYY-MM-DD` — the option value and the view's anchor date. */
  value: string;
  /** "Aug 31 – Sep 6". */
  label: string;
  start: string;
  end: string;
}

function toWeek(date: Date): BoardWeek {
  const start = startOfWeek(date, WEEK);
  const end = endOfWeek(date, WEEK);
  return {
    value: format(start, API_DATE),
    label: `${format(start, "MMM d")} – ${format(end, "MMM d")}`,
    start: format(start, API_DATE),
    end: format(end, API_DATE),
  };
}

/**
 * Every week that overlaps the month — the board shows one at a time (seven day
 * columns), so the month picker above it becomes a list of its weeks. The first
 * and last run into the neighbouring months, which is what the design's
 * "31 AUGUST … 6 SEPTEMBER" header shows too.
 */
export function monthWeeks(monthStart: string, monthEnd: string): BoardWeek[] {
  const end = parseISO(monthEnd);
  const weeks: BoardWeek[] = [];

  for (
    let cursor = startOfWeek(parseISO(monthStart), WEEK);
    isBefore(cursor, end) || format(cursor, API_DATE) === monthEnd;
    cursor = addDays(cursor, 7)
  ) {
    weeks.push(toWeek(cursor));
  }

  return weeks;
}

/** The week a date belongs to, in the same shape the list uses. */
export function weekOf(date: Date): BoardWeek {
  return toWeek(date);
}

/**
 * Which week to open a month on: the one holding today when the month is the
 * current one, otherwise its first — the same reflex as a calendar.
 */
export function defaultWeek(weeks: BoardWeek[], today = new Date()): BoardWeek | undefined {
  const current = format(startOfWeek(today, WEEK), API_DATE);
  return weeks.find((week) => week.value === current) ?? weeks[0];
}
