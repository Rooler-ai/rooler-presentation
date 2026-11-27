import { formatDate } from "@/shared/lib/format";

export { formatDate, formatMiles, formatMoney, titleCase } from "@/shared/lib/format";

/** Decimal-string RPM ("Trip Rate") → "$1.85" (— when missing/invalid). */
export const formatRpm = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? `$${n.toFixed(2)}` : "—";
};

/** `"Jan 01, 2026 – Jan 15, 2026"`, degrading gracefully as either end goes missing. */
export const formatDateRange = (
  start: string | null | undefined,
  end: string | null | undefined,
): string => {
  const s = formatDate(start);
  const e = formatDate(end);
  if (s === "—" && e === "—") return "—";
  if (s === "—") return e;
  if (e === "—") return s;
  return `${s} – ${e}`;
};
