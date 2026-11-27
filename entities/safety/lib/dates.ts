/**
 * Date labels shared by the Safety record pages (claim, dispute, incident
 * file): stage subs "Oct 9", heads "Sep 28, 2026", activity times
 * "Oct 8, 2026, 4:12 PM". A bare `yyyy-mm-dd` is a calendar day (no zone
 * shift); a timestamp is shown in the viewer's zone.
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseSafetyDate = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const day = DATE_ONLY.exec(value);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const shortFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const longFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** "Oct 9" — "" when missing. */
export const formatShortDate = (value: string | null | undefined): string => {
  const date = parseSafetyDate(value);
  return date ? shortFormatter.format(date) : "";
};

/** "Oct 9, 2026" — "" when missing. */
export const formatLongDate = (value: string | null | undefined): string => {
  const date = parseSafetyDate(value);
  return date ? longFormatter.format(date) : "";
};

/** "Oct 9, 2026, 4:12 PM" — "" when missing. */
export const formatDateTimeLabel = (value: string | null | undefined): string => {
  const date = parseSafetyDate(value);
  return date ? dateTimeFormatter.format(date) : "";
};

export const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Activity "when": "Just now" under a minute, else the date and time. */
export const formatActivityWhen = (value: string, now: Date = new Date()): string => {
  const date = parseSafetyDate(value);
  if (!date) return "";
  const diff = now.getTime() - date.getTime();
  if (diff >= 0 && diff < 60_000) return "Just now";
  return dateTimeFormatter.format(date);
};

/** Today as `yyyy-mm-dd` in the viewer's zone — the forms' default date. */
export const todayIso = (now: Date = new Date()): string => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

/** A `yyyy-mm-dd` picked in a form → an ISO timestamp at local noon (no day drift). */
export const dayToTimestamp = (day: string): string => {
  const date = parseSafetyDate(day);
  if (!date) return day;
  date.setHours(12, 0, 0, 0);
  return date.toISOString();
};

/** A timestamp → the `yyyy-mm-dd` a date field shows. */
export const timestampToDay = (value: string | null | undefined): string => {
  const date = parseSafetyDate(value);
  return date ? todayIso(date) : "";
};
