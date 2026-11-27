/**
 * Shared chart formatting for the analytics tabs: the daily-vs-monthly
 * bucketing rule (ONE implementation, a signature per side — the period
 * object for widgets, raw dates for the API mappers), the axis / tooltip date
 * patterns derived from it, fuel unit formatters, and the label/value row
 * every custom chart tooltip stacks.
 */

import { differenceInCalendarDays } from "date-fns";

import { todayIso } from "../api/period";
import type { AnalyticsPeriod } from "../model/types";

/**
 * Whether a range plots month buckets instead of daily points: daily caps out
 * at ~a quarter — longer ranges bucket by month instead. The API-mapper
 * signature — mappers hold parsed range bounds, not the picker's period object.
 */
export const isMonthlyRange = (start: Date, end: Date): boolean =>
  differenceInCalendarDays(end, start) > 92;

/** The same rule off the picker's period object — the widget signature. */
export const isMonthlyBuckets = (period: AnalyticsPeriod): boolean =>
  isMonthlyRange(period.start, period.end);

/** Axis tick: "MMM yyyy" for month buckets, "MMM d" for daily points. */
export const periodTickPattern = (period: AnalyticsPeriod): string =>
  isMonthlyBuckets(period) ? "MMM yyyy" : "MMM d";

/** Tooltip date: "July 2026" for month buckets, "Jul 5, 2026" for days. */
export const tooltipDatePattern = (period: AnalyticsPeriod): string =>
  isMonthlyBuckets(period) ? "MMMM yyyy" : "MMM d, yyyy";

/**
 * Drop the points of a daily / monthly series that lie after today. The
 * default period is the whole calendar week, so a chart drawn on Thursday
 * would otherwise run three zero days off a cliff and read as a crash. A
 * month bucket is dated on its first day, so the running month stays.
 */
export const clipFuturePoints = <T,>(
  points: readonly T[],
  dateOf: (point: T) => string,
  today: string = todayIso(),
): T[] => points.filter((point) => dateOf(point) <= today);

const gallonsFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const formatGallons = (value: number): string => `${gallonsFormatter.format(value)} gal`;

const ppgFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});

/** Pump prices carry a third decimal; `null` (no purchases) renders as "—". */
export const formatPricePerGallon = (value: number | null): string =>
  value === null ? "—" : ppgFormatter.format(value);

/** Label left, tabular value right — the row every custom chart tooltip stacks. */
export function TooltipRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex w-full items-center justify-between gap-6">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono font-medium tabular-nums text-foreground">{value}</span>
    </div>
  );
}
