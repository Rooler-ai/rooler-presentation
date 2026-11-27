/**
 * Period-bucketed profitability trends for the Overview tab (BAC-331 §1).
 * Row → clean DTO mapping only; the three endpoints bucket by *calculation
 * periods* (payroll weeks), not by the user's picked range — each row carries
 * its effective bounds and completeness flags, and those survive into the
 * DTOs because the widgets must render incomplete periods distinctly and
 * exclude them from self-computed averages.
 *
 * Null discipline (BAC-331): percentages/efficiency metrics (`margin_pct`,
 * `deadhead_pct`, `rpm`, `cpm`, `avg_mpg`) keep `null` = "not measured" so
 * charts can break the line; money and mile totals default to 0.
 */

import {
  analyticsCompanyProfitabilityTrendEndpoint,
  analyticsEmptyVsLoadedMilesTrendEndpoint,
  analyticsLoadStatusDistributionEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type {
  CompanyProfitabilityTrendRow,
  EmptyVsLoadedMilesTrendRow,
} from "@/shared/api/generated/models";
import {
  AnalyticsCompanyProfitabilityTrendEndpointDateBasis,
  AnalyticsEmptyVsLoadedMilesTrendEndpointDateBasis,
  AnalyticsLoadStatusDistributionEndpointDateBasis,
} from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

export interface TrendRangeParams {
  rangeStart: string;
  rangeEnd: string;
}

/** Per-period metadata every trend row shares. */
export interface TrendPeriodMeta {
  /** Backend bucket label, e.g. `"2026-33"`. */
  periodLabel: string;
  /** ISO date the bucket actually starts on (may precede the picked range). */
  effectiveStart: string | null;
  /** ISO date the bucket actually ends on (may extend past the picked range). */
  effectiveEnd: string | null;
  /** `false` — the period is still running; render distinctly, skip in averages. */
  isComplete: boolean;
  /** `false` — no payroll period was closed for this bucket; flag in tooltips. */
  isPayrollPeriod: boolean;
}

export interface ProfitabilityTrendPoint extends TrendPeriodMeta {
  gross: number;
  totalExpenses: number;
  profit: number;
  marginPct: number | null;
  rpm: number | null;
  cpm: number | null;
  avgMpg: number | null;
}

export interface MilesTrendPoint extends TrendPeriodMeta {
  loadedMiles: number;
  emptyMiles: number;
  deadheadPct: number | null;
  trips: number;
}

/**
 * A bucketed series plus the range it REALLY covers — the backend widens the
 * picked range outward to whole periods, so cards subtitle these bounds, not
 * the user's selection.
 */
export interface TrendSeries<P extends TrendPeriodMeta> {
  points: P[];
  effectiveStart: string | null;
  effectiveEnd: string | null;
  periodCount: number;
}

export interface LoadStatusShare {
  /** Normalized status key — also the chart color slot. */
  status: string;
  label: string;
  count: number;
  revenue: number;
  sharePct: number | null;
}

const toFilters = (params: TrendRangeParams) => ({
  start_date: params.rangeStart,
  end_date: params.rangeEnd,
});

/**
 * Decimal-string (the GET rows serialize money/miles as strings) → finite
 * number, or null — preserves the "not measured" signal.
 */
const num = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const periodMeta = (
  row: CompanyProfitabilityTrendRow | EmptyVsLoadedMilesTrendRow,
  index: number,
): TrendPeriodMeta => ({
  periodLabel: row.period_label ?? row.week ?? `period-${index}`,
  effectiveStart: row.effective_start ?? row.period_start ?? null,
  effectiveEnd: row.effective_end ?? row.period_end ?? null,
  // Missing flag → assume complete: only the trailing live period is flagged.
  isComplete: row.is_complete ?? true,
  isPayrollPeriod: row.is_payroll_period ?? true,
});

/** Buckets arrive unordered on occasion — the charts need a stable timeline. */
const byStart = <P extends TrendPeriodMeta>(a: P, b: P): number =>
  (a.effectiveStart ?? "").localeCompare(b.effectiveStart ?? "");

const toSeries = <P extends TrendPeriodMeta>(points: P[]): TrendSeries<P> => {
  const sorted = [...points].sort(byStart);
  return {
    points: sorted,
    effectiveStart: sorted[0]?.effectiveStart ?? null,
    effectiveEnd: sorted[sorted.length - 1]?.effectiveEnd ?? null,
    periodCount: sorted.length,
  };
};

/**
 * Gross / expenses / margin per calculation period. `date_basis` is required
 * by the endpoint; a load lands on its pickup day — the side the dispatch
 * dashboard already defaults to.
 */
export async function getProfitabilityTrend(
  params: TrendRangeParams,
): Promise<TrendSeries<ProfitabilityTrendPoint>> {
  const rows = await analyticsCompanyProfitabilityTrendEndpoint({
    ...toFilters(params),
    date_basis: AnalyticsCompanyProfitabilityTrendEndpointDateBasis.pickup,
  });
  return toSeries(
    rows.map((row, index): ProfitabilityTrendPoint => ({
      ...periodMeta(row, index),
      gross: num(row.gross) ?? 0,
      totalExpenses: num(row.total_expenses) ?? 0,
      profit: num(row.profit) ?? 0,
      marginPct: num(row.margin_pct),
      rpm: num(row.rpm),
      cpm: num(row.cpm),
      avgMpg: num(row.avg_mpg),
    })),
  );
}

/** Loaded + empty miles per calculation period, with the deadhead share. */
export async function getEmptyLoadedTrend(
  params: TrendRangeParams,
): Promise<TrendSeries<MilesTrendPoint>> {
  const rows = await analyticsEmptyVsLoadedMilesTrendEndpoint({
    ...toFilters(params),
    date_basis: AnalyticsEmptyVsLoadedMilesTrendEndpointDateBasis.pickup,
  });
  return toSeries(
    rows.map((row, index): MilesTrendPoint => ({
      ...periodMeta(row, index),
      loadedMiles: Math.round(num(row.loaded_miles) ?? 0),
      emptyMiles: Math.round(num(row.empty_miles) ?? 0),
      deadheadPct: num(row.deadhead_pct),
      trips: row.trips ?? 0,
    })),
  );
}

/**
 * Backend status spellings → the donut's canonical keys (the same registry
 * `loads-by-status-chart.tsx` colors by). Unknown statuses pass through
 * lowercased and get a fallback palette slot in the widget.
 */
const STATUS_ALIASES: Record<string, string> = {
  in_transit: "enroute",
  "in transit": "enroute",
  delivered: "completed",
  canceled: "cancelled",
};

const humanize = (status: string): string => {
  const words = status.replace(/[_-]+/g, " ").trim();
  return capitalize(words);
};

/** Share of loads per status across the selected range. */
export async function getLoadStatusDistribution(
  params: TrendRangeParams,
): Promise<LoadStatusShare[]> {
  const rows = await analyticsLoadStatusDistributionEndpoint({
    ...toFilters(params),
    date_basis: AnalyticsLoadStatusDistributionEndpointDateBasis.pickup,
  });
  return rows
    .map((row, index): LoadStatusShare => {
      const raw = (row.status || `status-${index}`).trim().toLowerCase();
      return {
        status: STATUS_ALIASES[raw] ?? raw,
        label: humanize(raw),
        count: row.load_count ?? 0,
        revenue: num(row.revenue) ?? 0,
        sharePct: num(row.share_pct),
      };
    })
    .filter((share) => share.count > 0)
    .sort((a, b) => b.count - a.count);
}
