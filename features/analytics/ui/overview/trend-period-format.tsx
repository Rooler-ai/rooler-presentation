/**
 * Shared bits for the period-bucketed trend charts (BAC-331 period rules):
 * the "real computed range" subtitle, axis ticks, and the complete/incomplete
 * line split both trend charts draw.
 */

import { format } from "date-fns";

import { parseIsoDate } from "@/shared/lib/format";
import type { TrendPeriodMeta, TrendSeries } from "../../api/overview-trends";

const fmt = (iso: string | null, pattern: string): string | null => {
  const day = iso ? parseIsoDate(iso) : undefined;
  return day ? format(day, pattern) : null;
};

/**
 * The range the backend REALLY aggregated — buckets widen the picked range
 * outward to whole calculation periods, so the card subtitles these bounds:
 * `"Jul 27 – Aug 23, 2026 · 4 periods"`.
 */
export function effectiveRangeLabel<P extends TrendPeriodMeta>(
  series: TrendSeries<P> | undefined,
): string | null {
  if (!series || series.periodCount === 0) return null;
  const start = fmt(series.effectiveStart, "MMM d");
  const end = fmt(series.effectiveEnd, "MMM d, yyyy");
  const range = start && end ? `${start} – ${end}` : (series.points[0]?.periodLabel ?? "");
  const count = `${series.periodCount} ${series.periodCount === 1 ? "period" : "periods"}`;
  return `${range} · ${count}`;
}

/** `"Aug 10 – Aug 16"` for tooltips; the raw label when bounds are missing. */
export function periodRangeLabel(point: TrendPeriodMeta): string {
  const start = fmt(point.effectiveStart, "MMM d");
  const end = fmt(point.effectiveEnd, "MMM d");
  return start && end ? `${start} – ${end}` : point.periodLabel;
}

/**
 * Split one metric into a solid (complete periods) and a dashed tail
 * (incomplete ones) series. The tail also carries the last complete point so
 * the dashed segment connects; real nulls stay null in BOTH series — with
 * `connectNulls={false}` they render as gaps, never as zeros.
 */
export function splitByCompleteness<P extends TrendPeriodMeta>(
  points: P[],
  pick: (point: P) => number | null,
): { solid: (number | null)[]; dashed: (number | null)[] } {
  return {
    solid: points.map((point) => (point.isComplete ? pick(point) : null)),
    dashed: points.map((point, index) =>
      !point.isComplete || points[index + 1]?.isComplete === false ? pick(point) : null,
    ),
  };
}

/** Footnote rows the trend tooltips share for the period flags. */
export function PeriodFlagNotes({ point }: { point: TrendPeriodMeta }) {
  if (point.isComplete && point.isPayrollPeriod) return null;
  return (
    <div className="grid gap-0.5 text-label-tertiary">
      {!point.isComplete && <span>Period still in progress</span>}
      {!point.isPayrollPeriod && <span>No payroll period</span>}
    </div>
  );
}

/**
 * Manual legend in the card header's right corner (the mock's placement):
 * square swatches for bars, a short strip (`line: true`) for line series.
 */
export function ChartHeaderLegend({
  items,
}: {
  items: { label: string; color: string; line?: boolean }[];
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-label-secondary">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span
            className={item.line ? "h-0.5 w-3 rounded-full" : "size-2 rounded-[2px]"}
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}
