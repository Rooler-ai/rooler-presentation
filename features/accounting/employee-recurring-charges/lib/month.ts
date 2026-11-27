/**
 * A recurring charge runs in calendar months: `YYYY-MM` in requests. Pure
 * string maths — a `Date` in the viewer's zone would move a month's first day
 * into the month before for anyone west of UTC.
 */

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const isChargeMonth = (value: string | null | undefined): value is string =>
  typeof value === "string" && MONTH_RE.test(value);

/** `2026-11` stays; a month's first day (`2026-11-01`) or a datetime is cut to its month. */
export const toChargeMonth = (value: string): string => value.slice(0, 7);

/** The month of `now` in the viewer's own calendar. */
export const currentChargeMonth = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

/** `2026-11` or `2026-11-01` → "Nov 2026"; nothing → "—"; anything else comes back as it is. */
export const chargeMonthLabel = (month: string | null | undefined): string => {
  if (!month) return "—";
  const match = /^(\d{4})-(\d{2})/.exec(month);
  const name = match ? MONTH_NAMES[Number(match[2]) - 1] : undefined;
  return match && name ? `${name} ${match[1]}` : month;
};

/** `2026-11` → `2026-11-01`, the value the shared `MonthYearField` holds; not a month → `""`. */
export const chargeMonthToIsoDate = (month: string): string =>
  isChargeMonth(month) ? `${month}-01` : "";

/** `MonthYearField`'s `2026-11-01` → `2026-11`; its empty (incomplete) value stays `""`. */
export const isoDateToChargeMonth = (isoDate: string): string => {
  const month = toChargeMonth(isoDate);
  return isChargeMonth(month) ? month : "";
};
