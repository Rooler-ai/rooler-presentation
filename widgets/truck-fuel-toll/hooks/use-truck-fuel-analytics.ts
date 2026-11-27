"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import {
  analyticsTruckFuelCardsEndpoint,
  analyticsTruckFuelCostVsEfficiencyEndpoint,
  analyticsTruckFuelUsageEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type { TruckFuelRow } from "@/shared/api/generated/models";
import { monthWindows, type WindowedRows } from "@/shared/lib/analytics-windows";

const fuelKey = (scopeKey: ScopeKey, truckUuid: string, section: string) =>
  ["trucks", scopeKey, "analytics", truckUuid, `fuel-${section}`] as const;

/**
 * Nullable decimal string → number; `null` means "no telematics data" and
 * must survive the parse — it is not a zero.
 */
const parseDecimalOrNull = (value: string | null | undefined): number | null => {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Required twin — the API's pattern guarantees the format, the guard catches regressions. */
const parseDecimal = (value: string): number => parseDecimalOrNull(value) ?? 0;

/** `TruckFuelRow` with its decimal strings parsed for the KPI cards. */
export interface TruckFuelCardMetrics {
  fleet_profit: number;
  fuel_waste: number | null;
  avg_mpg: number | null;
  cost_per_mile: number | null;
  deadhead_pct: number | null;
  utilization: number | null;
  idle_hours: number | null;
}

const toCardMetrics = (row: TruckFuelRow): TruckFuelCardMetrics => ({
  fleet_profit: parseDecimal(row.fleet_profit),
  fuel_waste: parseDecimalOrNull(row.fuel_waste),
  avg_mpg: parseDecimalOrNull(row.avg_mpg),
  cost_per_mile: parseDecimalOrNull(row.cost_per_mile),
  deadhead_pct: parseDecimalOrNull(row.deadhead_pct),
  utilization: parseDecimalOrNull(row.utilization),
  idle_hours: parseDecimalOrNull(row.idle_hours),
});

/** KPI strip (`GET /analytics/truck-fuel-cards`), current vs previous month (BAC-319). */
export function useTruckFuelCardsQuery(truckUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelKey(scopeKey, truckUuid, "cards"),
    queryFn: async (): Promise<WindowedRows<TruckFuelCardMetrics>> => {
      const windows = monthWindows();
      // Each window's aggregate arrives as a single row now, not a one-row list.
      const [current, previous] = await Promise.all([
        analyticsTruckFuelCardsEndpoint({ truck_id: truckUuid, ...windows.current }),
        analyticsTruckFuelCardsEndpoint({ truck_id: truckUuid, ...windows.previous }),
      ]);
      return { current: toCardMetrics(current), previous: toCardMetrics(previous) };
    },
    enabled: Boolean(truckUuid),
  });
}

/** Used/wasted donut split for the current month. */
export function useTruckFuelUsageQuery(truckUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelKey(scopeKey, truckUuid, "usage"),
    queryFn: async () => {
      // The split arrives as a single row now, not a one-row list.
      const row = await analyticsTruckFuelUsageEndpoint({
        truck_id: truckUuid,
        ...monthWindows().current,
      });
      return {
        used_pct: parseDecimalOrNull(row.used_pct),
        wasted_pct: parseDecimalOrNull(row.wasted_pct),
      };
    },
    enabled: Boolean(truckUuid),
  });
}

/**
 * Daily toll/cost/efficiency series over the current month — the design's
 * x-axis runs 1–30, and the endpoint returns a continuous daily series
 * (zero-spend days are a real 0, no gaps). Decimal strings parsed for the
 * chart.
 */
export function useTruckFuelCostEfficiencyQuery(truckUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelKey(scopeKey, truckUuid, "cost-efficiency"),
    queryFn: async () => {
      const rows = await analyticsTruckFuelCostVsEfficiencyEndpoint({
        truck_id: truckUuid,
        ...monthWindows().current,
      });
      return rows.map((row) => ({
        period: row.period,
        fuel_cost: parseDecimal(row.fuel_cost),
        toll_cost: parseDecimal(row.toll_cost),
        efficiency: parseDecimalOrNull(row.efficiency),
      }));
    },
    enabled: Boolean(truckUuid),
  });
}
