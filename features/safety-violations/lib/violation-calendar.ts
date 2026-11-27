import { endOfMonth, format } from "date-fns";

/** The header calendar's step (Figma 6012:85464: the "Month" cell — Month / Year). */
export type CalendarUnit = "month" | "year";

/** The page's period on the calendar: a month of a year, or a whole year. */
export interface ViolationCalendar {
  unit: CalendarUnit;
  year: number;
  /** 0–11; kept while a year is shown, so stepping back to Month returns to it. */
  month: number;
}

export const CALENDAR_UNIT_LABELS: Record<CalendarUnit, string> = {
  month: "Month",
  year: "Year",
};

/** Opens on `today`'s month. */
export const calendarFor = (today: Date): ViolationCalendar => ({
  unit: "month",
  year: today.getFullYear(),
  month: today.getMonth(),
});

/** "2026 May" (year first, as the design's period pill reads) or "2026". */
export const calendarLabel = (calendar: ViolationCalendar): string =>
  calendar.unit === "year"
    ? String(calendar.year)
    : `${calendar.year} ${format(new Date(calendar.year, calendar.month, 1), "MMMM")}`;

/** ‹ / ›: a month, or a year, back (-1) or on (+1). */
export function stepCalendar(calendar: ViolationCalendar, direction: -1 | 1): ViolationCalendar {
  if (calendar.unit === "year") return { ...calendar, year: calendar.year + direction };
  const date = new Date(calendar.year, calendar.month + direction, 1);
  return { ...calendar, year: date.getFullYear(), month: date.getMonth() };
}

/** › stops at `today`'s month (or year): nothing has been inspected after it. */
export function canStepForward(calendar: ViolationCalendar, today: Date): boolean {
  if (calendar.unit === "year") return calendar.year < today.getFullYear();
  return (
    calendar.year < today.getFullYear() ||
    (calendar.year === today.getFullYear() && calendar.month < today.getMonth())
  );
}

/** The first and last day the period covers, `yyyy-MM-dd`. */
export function calendarRange(calendar: ViolationCalendar): { from: string; to: string } {
  const start =
    calendar.unit === "year"
      ? new Date(calendar.year, 0, 1)
      : new Date(calendar.year, calendar.month, 1);
  const end = calendar.unit === "year" ? new Date(calendar.year, 11, 31) : endOfMonth(start);
  return { from: format(start, "yyyy-MM-dd"), to: format(end, "yyyy-MM-dd") };
}

/** The range as `GET /safety/violations` and `/summary` take it (BAC-484 / 485): inclusive, by the inspection's date. */
export interface ViolationDateRange {
  date_from: string;
  date_to: string;
}

export const calendarParams = (calendar: ViolationCalendar): ViolationDateRange => {
  const { from, to } = calendarRange(calendar);
  return { date_from: from, date_to: to };
};
