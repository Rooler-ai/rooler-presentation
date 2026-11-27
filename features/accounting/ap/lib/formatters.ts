/**
 * Pure display formatters for Accounts Payable. Amounts/miles arrive from the
 * API as decimal strings; periods as ISO dates. Everything here is presentation
 * only — no rounding that the server would disagree with on totals.
 */

import { formatDate, formatMoney, formatRate, titleCase } from "@/shared/lib/format";

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

/** Decimal-string money → "$1,234.56" (falls back to the raw string). */
export const formatApMoney = formatMoney;

/** A per-mile rate → "$0.1234" (the shared `formatRate`). */
export const formatApRate = formatRate;

/** ISO date / datetime → "May 25, 2026" (— when missing/invalid). */
export const formatApDate = formatDate;

/** Pay period as "May 19 – May 25, 2026". */
export const formatApPeriod = (
  start: string | null | undefined,
  end: string | null | undefined,
): string => {
  if (!start || !end) return "—";
  return `${formatApDate(start)} – ${formatApDate(end)}`;
};

/** Decimal-string miles → "12,345 mi". */
export const formatApMiles = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? `${numberFormatter.format(parsed)} mi` : value;
};

/** snake_case enum value → "Title Case". */
export const formatApStatus = titleCase;

/**
 * Contract rate for display. `rate_type` "cpm" → "$0.55/mi"; "percentage" →
 * "92%" (accepts a 0–1 fraction or a 0–100 percent). Returns "—" when unset.
 */
export const formatContractRate = (
  rateType: string | null | undefined,
  rateValue: string | null | undefined,
): string => {
  if (rateValue === null || rateValue === undefined || rateValue === "") return "—";
  const n = Number(rateValue);
  if (rateType === "percentage") {
    if (!Number.isFinite(n)) return rateValue;
    const pct = n > 0 && n <= 1 ? n * 100 : n;
    return `${pct.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
  }
  if (rateType === "cpm") {
    return Number.isFinite(n) ? `${formatApMoney(rateValue)}/mi` : rateValue;
  }
  return rateValue;
};
