/**
 * Real backend implementation of {@link AnalyticsAdapter} over the typed
 * analytics endpoints (GET + `{start_date, end_date}` query params). Decimal
 * money arrives as JSON strings (house convention) and telemetry stays
 * nullable — both are normalized here so the widgets keep consuming clean
 * domain DTOs.
 */

import { eachDayOfInterval, eachMonthOfInterval } from "date-fns";

import {
  analyticsDailyRpmGrossTrendEndpoint,
  analyticsDispatchAnalyticsSummaryEndpoint,
  analyticsDispatchAnalyticsUtilizationGapReasonsEndpoint,
  analyticsDispatchOperationsLoadsEndpoint,
  analyticsDispatcherPerformanceComparisonEndpoint,
  analyticsStateMarketAnalysisEndpoint,
  analyticsTopCustomersByRevenueDetailEndpoint,
  analyticsTopDriversByRevenueDetailEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type { DispatchLoadsFunnelRow, DispatchSummaryRow } from "@/shared/api/generated/models";
import {
  AnalyticsDailyRpmGrossTrendEndpointDateBasis,
  AnalyticsStateMarketAnalysisEndpointStopType,
} from "@/shared/api/generated/models";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";

import type {
  AnalyticsAdapter,
  AnalyticsRangeParams,
  DispatchFigures,
  OperationsFigures,
  RevenuePoint,
  StateVolume,
  StateVolumeSide,
  StatusCount,
} from "../model/types";
// The shared daily-vs-monthly bucketing rule (API-mapper signature).
import { isMonthlyRange } from "../ui/chart-format";
// Pure data (no React): the state list is the map's registry, reused here to
// normalize whatever spelling the backend returns into 2-letter codes.
import { US_STATE_PATHS } from "../ui/us-state-paths";
import { mapByCompany } from "./by-company";

const toFilters = (params: AnalyticsRangeParams) => ({
  start_date: params.rangeStart,
  end_date: params.rangeEnd,
});

/** Decimal wire string → number; missing/non-numeric → null (BAC-331: null ≠ 0). */
const numOrNull = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Decimal wire string → number, folding missing to 0 (money aggregates only). */
const num = (value: string | null | undefined): number => numOrNull(value) ?? 0;

/** Lifecycle order for the "Loads by status" bars. */
const STATUS_CELLS: {
  status: string;
  label: string;
  pick: (r: DispatchLoadsFunnelRow) => number;
}[] = [
  { status: "unassigned", label: "Unassigned", pick: (r) => r.unassigned },
  { status: "assigned", label: "Assigned", pick: (r) => r.assigned },
  { status: "dispatched", label: "Dispatched", pick: (r) => r.dispatched },
  { status: "enroute", label: "Enroute", pick: (r) => r.enroute },
  { status: "completed", label: "Completed", pick: (r) => r.completed },
  { status: "cancelled", label: "Cancelled", pick: (r) => r.cancelled },
];

const dispatchFigures = (summary: DispatchSummaryRow): DispatchFigures => ({
  revenue: num(summary.gross_total),
  rpm: numOrNull(summary.rpm),
});

const operationsFigures = (row: DispatchLoadsFunnelRow): OperationsFigures => ({
  loads: row.total_loads,
  statuses: STATUS_CELLS.map(({ status, label, pick }): StatusCount => ({
    status,
    label,
    count: pick(row),
  })),
});

const CODE_TO_NAME = new Map(US_STATE_PATHS.map((s) => [s.code, s.name]));
const NAME_TO_CODE = new Map(US_STATE_PATHS.map((s) => [s.name.toLowerCase(), s.code]));

/** `"TX"` / `"Texas"` / `"tx"` → `"TX"`; anything unknown → null. */
const normalizeStateCode = (state: string | null | undefined): string | null => {
  if (!state) return null;
  const trimmed = state.trim();
  const upper = trimmed.toUpperCase();
  if (CODE_TO_NAME.has(upper)) return upper;
  return NAME_TO_CODE.get(trimmed.toLowerCase()) ?? null;
};

const emptySide = (): StateVolumeSide => ({ revenue: 0, trips: 0, miles: 0, tier: null });

/** Live values observed: "High" / "Mid" / "Low". */
const normalizeTier = (tier: string | null | undefined): StateVolumeSide["tier"] => {
  const lower = tier?.trim().toLowerCase();
  return lower === "low" || lower === "mid" || lower === "high" ? lower : null;
};

export const apiAnalyticsAdapter: AnalyticsAdapter = {
  // Both aggregate cards return a single row object (no array to unwrap).
  // Per-range primitives only — the KPI composition (current + previous
  // period) lives in `use-analytics.ts`, where per-range query keys let the
  // status chart reuse the same operations fetch instead of repeating it.
  // `by_company` rides along (null under one company) through the same mappers.
  async getDispatchTotals(params) {
    const summary = await analyticsDispatchAnalyticsSummaryEndpoint(toFilters(params));
    return {
      ...dispatchFigures(summary),
      byCompany: mapByCompany(summary.by_company, (entry) => dispatchFigures(entry.summary)),
    };
  },

  async getOperationsSnapshot(params) {
    const row = await analyticsDispatchOperationsLoadsEndpoint(toFilters(params));
    return {
      ...operationsFigures(row),
      byCompany: mapByCompany(row.by_company, (entry) => operationsFigures(entry.summary)),
    };
  },

  async getRevenueSeries(params) {
    /* `date_basis` is required by this endpoint (and only this one, so it
       can't live in `toFilters` — the others reject unknown fields). No UI
       toggle for it yet: a load's gross lands on its pickup day, the side the
       dispatch dashboard already defaults to (see the US map's tabs). */
    const rows = await analyticsDailyRpmGrossTrendEndpoint({
      ...toFilters(params),
      date_basis: AnalyticsDailyRpmGrossTrendEndpointDateBasis.pickup,
    });
    const byDay = new Map<string, number>();
    for (const row of rows) {
      byDay.set(row.day.slice(0, 10), num(row.load_gross));
    }

    const start = parseIsoDate(params.rangeStart);
    const end = parseIsoDate(params.rangeEnd);
    if (!start || !end) return [];

    // The endpoint is daily; ranges too long for daily points (the year view,
    // long custom slices) plot months instead — bucket and sum.
    if (isMonthlyRange(start, end)) {
      const byMonth = new Map<string, number>();
      for (const month of eachMonthOfInterval({ start, end })) {
        byMonth.set(toIsoDate(month), 0);
      }
      for (const [day, revenue] of byDay) {
        const key = `${day.slice(0, 7)}-01`;
        if (byMonth.has(key)) byMonth.set(key, byMonth.get(key)! + revenue);
      }
      return [...byMonth.entries()].map(([date, revenue]) => ({
        date,
        revenue: Math.round(revenue),
      }));
    }

    // Quiet days come back missing, not zero — fill the axis so weeks and
    // months keep their full width.
    return eachDayOfInterval({ start, end }).map((day): RevenuePoint => {
      const iso = toIsoDate(day);
      return { date: iso, revenue: Math.round(byDay.get(iso) ?? 0) };
    });
  },

  async getTopDrivers(params) {
    const rows = await analyticsTopDriversByRevenueDetailEndpoint(toFilters(params));
    return rows
      .map((row) => ({
        driverId: row.driver_name,
        driverUuid: row.driver_uuid ?? null,
        name: row.driver_name,
        revenue: num(row.revenue),
        loads: row.booked_loads,
        miles: Math.round(num(row.empty_miles) + num(row.loaded_miles)),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  },

  async getDispatcherPerformance(params) {
    const rows = await analyticsDispatcherPerformanceComparisonEndpoint(toFilters(params));
    return rows
      .map((row) => ({
        dispatcherId: row.dispatcher_uuid ?? row.dispatcher_name,
        dispatcherUuid: row.dispatcher_uuid ?? null,
        name: row.dispatcher_name,
        employmentStatus: row.employment_status ?? null,
        loads: row.loads,
        drivers: row.driver_count,
        grossTotal: num(row.total_gross),
        driverPay: num(row.driver_pay),
        miles: Math.round(num(row.total_miles)),
        // BAC-331: rates and percentages are telemetry — a missing value
        // means "not measured", never a measured 0; the card renders "—".
        rpm: numOrNull(row.rpm),
        net: num(row.net),
        netPct: numOrNull(row.net_pct),
        utilizationPct: numOrNull(row.driver_utilization_pct),
        avgGrossPerDriverWeek: num(row.avg_gross_per_driver_per_week),
      }))
      .sort((a, b) => b.grossTotal - a.grossTotal);
  },

  async getUtilizationGapReasons(params) {
    const rows = await analyticsDispatchAnalyticsUtilizationGapReasonsEndpoint(toFilters(params));
    return rows
      .map((row) => ({
        reason: row.reason,
        days: row.uncovered_driver_days,
        // BAC-331: null share = "not computed", rendered as "—", never 0%.
        sharePct: numOrNull(row.share_pct),
      }))
      .sort((a, b) => b.days - a.days);
  },

  async getTopCustomers(params) {
    const rows = await analyticsTopCustomersByRevenueDetailEndpoint(toFilters(params));
    return rows
      .map((row) => ({
        customerId: row.customer_name,
        brokerUuid: row.broker_uuid ?? null,
        name: row.customer_name,
        loads: row.booked_loads,
        revenue: num(row.revenue),
        phases: {
          upcoming: row.upcoming,
          dispatched: row.dispatched,
          inTransit: row.in_transit,
          delivered: row.delivered,
          canceled: row.canceled,
        },
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  },

  async getStateVolumes(params, side) {
    const rows = await analyticsStateMarketAnalysisEndpoint({
      ...toFilters(params),
      // "delivery" replaces the old catalog's "dropoff", which never matched
      // the card's SQL and silently returned pickup data — real fix upstream.
      stop_type:
        side === "pickup"
          ? AnalyticsStateMarketAnalysisEndpointStopType.pickup
          : AnalyticsStateMarketAnalysisEndpointStopType.delivery,
    });

    const volumes = new Map<string, StateVolume>();
    const sideFor = (code: string): StateVolume => {
      let volume = volumes.get(code);
      if (!volume) {
        volume = {
          state: code,
          stateName: CODE_TO_NAME.get(code) ?? code,
          pickup: emptySide(),
          delivery: emptySide(),
        };
        volumes.set(code, volume);
      }
      return volume;
    };

    for (const row of rows) {
      const code = normalizeStateCode(row.state);
      if (!code) continue;
      sideFor(code)[side] = {
        revenue: num(row.total_revenue),
        trips: row.loads,
        miles: Math.round(num(row.total_miles)),
        tier: normalizeTier(row.market_tier),
      };
    }

    return [...volumes.values()];
  },
};
