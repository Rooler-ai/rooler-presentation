import { format, isValid, parseISO } from "date-fns";

/** A server day ("2026-11-26") as a local calendar date; null when missing or broken. */
export const parseDay = (value: unknown): Date | null => {
  if (typeof value !== "string" || !value) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

/** The year of the response's `today` (the company's day). */
export const yearOf = (today: string): number => parseDay(today)?.getFullYear() ?? NaN;

/** "Nov 26", plus ", 2027" outside `today`'s year; "" when missing. */
export function dayLabel(value: unknown, today: string): string {
  const date = parseDay(value);
  if (!date) return "";
  return date.getFullYear() === yearOf(today) ? format(date, "MMM d") : format(date, "MMM d, yyyy");
}

/** "June 2026" (the methodology document's month). */
export const monthYearLabel = (value: unknown): string => {
  const date = parseDay(value);
  return date ? format(date, "MMMM yyyy") : "";
};

/** "November". */
export const monthName = (value: unknown): string => {
  const date = parseDay(value);
  return date ? format(date, "MMMM") : "";
};

/** "Dec". */
export const shortMonth = (value: unknown): string => {
  const date = parseDay(value);
  return date ? format(date, "MMM") : "";
};

/** "Oct 2027" (the card's end column). */
export const shortMonthYear = (value: unknown): string => {
  const date = parseDay(value);
  return date ? format(date, "MMM yyyy") : "";
};

/** A table column head: "Now" first, then "Nov", "Dec", "Jan ’27", "Feb"… */
export function columnLabel(value: unknown, index: number): string {
  if (index === 0) return "Now";
  const date = parseDay(value);
  if (!date) return "";
  return date.getMonth() === 0 ? format(date, "MMM ’yy") : format(date, "MMM");
}
