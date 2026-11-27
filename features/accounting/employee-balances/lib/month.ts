/**
 * A balance works in calendar months: `YYYY-MM` in the create request, and a
 * month in responses that may come as `2026-11` or as its first day
 * (`2026-11-01`). Pure string maths — a `Date` in the viewer's zone would move
 * a month's first day into the month before for anyone west of UTC.
 */

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTH_PREFIX_RE = /^(\d{4})-(0[1-9]|1[0-2])/;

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

/** `2026-11` — the shape `first_month` is sent in. */
export const isBalanceMonth = (value: string | null | undefined): value is string =>
  typeof value === "string" && MONTH_RE.test(value);

/** `2026-11` or `2026-11-01` → "Nov 2026"; "—" when missing, the raw value when it is neither. */
export const formatBalanceMonth = (value: string | null | undefined): string => {
  if (!value) return "—";
  const match = MONTH_PREFIX_RE.exec(value);
  if (!match) return value;
  return `${MONTH_NAMES[Number(match[2]) - 1]} ${match[1]}`;
};

/** `2026-11` → `2026-11-01`, the value the shared `MonthYearField` holds; not a month → `""`. */
export const balanceMonthToIsoDate = (month: string | null | undefined): string =>
  isBalanceMonth(month) ? `${month}-01` : "";

/** `MonthYearField`'s `2026-11-01` → `2026-11`; its empty (half-typed) value stays `""`. */
export const isoDateToBalanceMonth = (isoDate: string | null | undefined): string => {
  const month = isoDate ? isoDate.slice(0, 7) : "";
  return isBalanceMonth(month) ? month : "";
};
