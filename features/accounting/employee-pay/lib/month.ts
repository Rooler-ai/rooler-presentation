/**
 * Employee pay works in calendar months: `YYYY-MM` in requests and in the URL,
 * the month's first day (`2026-11-01`) in responses. Pure string maths — a
 * `Date` in the viewer's zone would move a month's first day into the month
 * before for anyone west of UTC.
 */

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const isPayMonth = (value: string | null | undefined): value is string =>
  typeof value === "string" && MONTH_RE.test(value);

/** The month of `now` in the viewer's own calendar. */
export const currentPayMonth = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

/** `2026-11`, +1 → `2026-12`; `2026-12`, +1 → `2027-01`. */
export const shiftPayMonth = (month: string, delta: number): string => {
  const match = MONTH_RE.exec(month);
  if (!match) return month;
  const index = Number(match[1]) * 12 + (Number(match[2]) - 1) + delta;
  const year = Math.floor(index / 12);
  return `${year}-${String((index % 12) + 1).padStart(2, "0")}`;
};

/** `2026-11` or `2026-11-01` → "November 2026"; anything else comes back as it is. */
export const payMonthLabel = (month: string | null | undefined): string => {
  if (!month) return "—";
  const match = /^(\d{4})-(\d{2})/.exec(month);
  const name = match ? MONTH_NAMES[Number(match[2]) - 1] : undefined;
  return match && name ? `${name} ${match[1]}` : month;
};

/** A response's `2026-11-01` → the request's `2026-11`. */
export const toPayMonth = (value: string): string => value.slice(0, 7);

/** "Nov 2026" — a month in a table cell. */
export const payMonthShortLabel = (month: string | null | undefined): string => {
  if (!month) return "—";
  const match = /^(\d{4})-(\d{2})/.exec(month);
  const name = match ? MONTH_NAMES[Number(match[2]) - 1] : undefined;
  return match && name ? `${name.slice(0, 3)} ${match[1]}` : month;
};

/** The periods a person's pay history is read over. */
export type PayHistoryPeriod = "last_12" | "this_year" | "last_year";

export const PAY_HISTORY_PERIOD_LABELS: Record<PayHistoryPeriod, string> = {
  last_12: "Last 12 months",
  this_year: "This year",
  last_year: "Last year",
};

/**
 * The `from` / `to` of a period. "Last 12 months" sends nothing: it is the
 * backend's own default, so the two can never disagree about where it starts.
 */
export const payHistoryRange = (
  period: PayHistoryPeriod,
  now: Date = new Date(),
): { from?: string; to?: string } => {
  if (period === "last_12") return {};
  const year = now.getFullYear() - (period === "last_year" ? 1 : 0);
  return { from: `${year}-01`, to: `${year}-12` };
};

/** The ranges the salary report is read over — the backend takes twelve months at most. */
export type SalaryReportPeriod = "last_3" | "last_6" | "last_12" | "this_year" | "last_year";

export const SALARY_REPORT_PERIOD_LABELS: Record<SalaryReportPeriod, string> = {
  last_3: "Last 3 months",
  last_6: "Last 6 months",
  last_12: "Last 12 months",
  this_year: "This year",
  last_year: "Last year",
};

export const isSalaryReportPeriod = (value: unknown): value is SalaryReportPeriod =>
  typeof value === "string" && value in SALARY_REPORT_PERIOD_LABELS;

/**
 * A period's first and last month (`YYYY-MM`, both inclusive). "Last N months"
 * ends on the current month; "This year" runs January to the current month —
 * the months ahead have no pay yet.
 */
export const salaryReportRange = (
  period: SalaryReportPeriod,
  now: Date = new Date(),
): { start_month: string; end_month: string } => {
  const current = currentPayMonth(now);
  if (period === "this_year") return { start_month: `${now.getFullYear()}-01`, end_month: current };
  if (period === "last_year") {
    const year = now.getFullYear() - 1;
    return { start_month: `${year}-01`, end_month: `${year}-12` };
  }
  const months = period === "last_3" ? 3 : period === "last_6" ? 6 : 12;
  return { start_month: shiftPayMonth(current, -(months - 1)), end_month: current };
};

/** The most months one salary report covers (`400 range` past it). */
export const SALARY_REPORT_MAX_MONTHS = 12;

/** Months from `start` to `end`, both inclusive (`2026-01`…`2026-03` → 3); under 1 when `end` is earlier. */
export const payMonthSpan = (start: string, end: string): number => {
  const [startYear = 0, startMonth = 0] = start.split("-").map(Number);
  const [endYear = 0, endMonth = 0] = end.split("-").map(Number);
  return (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
};

/**
 * Why a typed range cannot be asked for — said under the fields, so the
 * request the backend would refuse is never sent — or `null` when it can.
 */
export const salaryReportRangeError = (
  start: string | null | undefined,
  end: string | null | undefined,
): string | null => {
  if (!isPayMonth(start) || !isPayMonth(end)) return "Enter the first and the last month";
  const span = payMonthSpan(start, end);
  if (span < 1) return "The last month is before the first";
  if (span > SALARY_REPORT_MAX_MONTHS) return `${SALARY_REPORT_MAX_MONTHS} months at most`;
  return null;
};

/** "Sep 2026 – Nov 2026"; one month reads as itself. */
export const payMonthRangeLabel = (start: string, end: string): string =>
  toPayMonth(start) === toPayMonth(end)
    ? payMonthShortLabel(start)
    : `${payMonthShortLabel(start)} – ${payMonthShortLabel(end)}`;
