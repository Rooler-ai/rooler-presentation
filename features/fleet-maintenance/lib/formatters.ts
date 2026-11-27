/** Pure display formatters for Fleet Maintenance. Presentation only. */

export { formatDate, formatMiles } from "@/shared/lib/format";

const milesFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Decimal-string → "1,234 mi remaining" / "1,234 mi overdue" (— when missing). */
export const formatMilesUntilDue = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  const abs = milesFormatter.format(Math.abs(n));
  return n < 0 ? `${abs} mi overdue` : `${abs} mi remaining`;
};

/** Days-until-due number → "in 5 days" / "today" / "3 days overdue" (— when missing). */
export const formatDaysUntilDue = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return "—";
  if (value === 0) return "Today";
  return value < 0 ? `${Math.abs(value)} days overdue` : `in ${value} days`;
};
