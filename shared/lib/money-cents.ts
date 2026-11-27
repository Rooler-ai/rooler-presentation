import { formatMoney } from "@/shared/lib/format";

export type MoneyInput = string | number | null | undefined;

const DECIMAL_PATTERN = /^([+-]?)(\d*)(?:\.(\d*))?$/;

/**
 * Money as whole cents, for sums over amounts the API sends as decimal strings
 * ("770.00"). The payroll reports and the payout grids add them up here.
 */

/**
 * A decimal-string amount as whole cents. The API sends money as strings
 * ("770.00"); adding them as floats drifts (`0.1 + 0.2`), so every sum on the
 * page is done in cents. Read digit by digit, a third decimal rounds half away
 * from zero. Missing or unreadable → 0.
 */
export const toCents = (value: MoneyInput): number => {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value * 100) : 0;
  const match = DECIMAL_PATTERN.exec(value.trim());
  if (!match || (!match[2] && !match[3])) return 0;
  const [, sign, whole = "", fraction = ""] = match;
  const padded = `${fraction}000`;
  const cents =
    Number(whole || "0") * 100 + Number(padded.slice(0, 2)) + (padded[2]! >= "5" ? 1 : 0);
  // `|| 0`: "-0.00" is zero, not negative zero.
  return (sign === "-" ? -cents : cents) || 0;
};

/** The sum of several amounts, in cents. */
export const sumCents = (...values: readonly MoneyInput[]): number =>
  values.reduce<number>((total, value) => total + toCents(value), 0);

/** Cents → "$1,234.56". */
export const formatCents = (cents: number): string => formatMoney(cents / 100);
