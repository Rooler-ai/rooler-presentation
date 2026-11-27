/**
 * Display formatters for Bills. Amounts arrive as decimal strings, periods as
 * ISO dates. Presentation only — no rounding the server would disagree with.
 */

import { formatDate, formatMoney, capitalize } from "@/shared/lib/format";

const qtyFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

/** Decimal-string money → "$1,234.56" (— when missing). */
export const formatBillMoney = formatMoney;

/** ISO date → "May 25, 2026" (— when missing/invalid). */
export const formatBillDate = formatDate;

/** Period as "May 19 – May 25, 2026"; "—" when either side missing. */
export const formatBillPeriod = (
  start: string | null | undefined,
  end: string | null | undefined,
): string => {
  if (!start && !end) return "—";
  if (start && end) return `${formatBillDate(start)} – ${formatBillDate(end)}`;
  return formatBillDate(start ?? end);
};

/** Decimal-string quantity → "1.5" (— when missing). */
export const formatBillQty = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? qtyFormatter.format(parsed) : value;
};

/** Decimal-string percentage (e.g. "88.000", an owner contract's share) →
 * "88%" (— when missing). */
export const formatBillPercent = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return value;
  return `${parsed.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
};

/** snake_case / free-form → "Title Case". */
export const formatBillType = (value: string | null | undefined): string => {
  if (!value) return "—";
  return value
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => capitalize(part))
    .join(" ");
};
