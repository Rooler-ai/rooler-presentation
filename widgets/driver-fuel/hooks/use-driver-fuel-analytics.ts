"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import {
  analyticsDriverFuelCardsEndpoint,
  analyticsDriverFuelCostVsEfficiencyEndpoint,
  analyticsDriverFuelUsageEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type { DriverFuelRow } from "@/shared/api/generated/models";
import {
  monthWindows,
  trailingWeeksWindow,
  type WindowedRows,
} from "@/shared/lib/analytics-windows";

const fuelKey = (scopeKey: ScopeKey, driverUuid: string, section: string) =>
  ["drivers", scopeKey, "analytics", driverUuid, `fuel-${section}`] as const;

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

/** `DriverFuelRow` with its decimal strings parsed for the KPI cards. */
export interface DriverFuelCardMetrics {
  fuel_expensed: number;
  fuel_waste: number | null;
  avg_mpg: number | null;
  cost_per_mile: number | null;
  utilization: number | null;
}

const toCardMetrics = (row: DriverFuelRow): DriverFuelCardMetrics => ({
  fuel_expensed: parseDecimal(row.fuel_expensed),
  fuel_waste: parseDecimalOrNull(row.fuel_waste),
  avg_mpg: parseDecimalOrNull(row.avg_mpg),
  cost_per_mile: parseDecimalOrNull(row.cost_per_mile),
  utilization: parseDecimalOrNull(row.utilization),
});

/** KPI strip (`GET /analytics/driver-fuel-cards`), current vs previous month. */
export function useDriverFuelCardsQuery(driverUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelKey(scopeKey, driverUuid, "cards"),
    queryFn: async (): Promise<WindowedRows<DriverFuelCardMetrics>> => {
      const windows = monthWindows();
      // Each window's aggregate arrives as a single row now, not a one-row list.
      const [current, previous] = await Promise.all([
        analyticsDriverFuelCardsEndpoint({ driver_id: driverUuid, ...windows.current }),
        analyticsDriverFuelCardsEndpoint({ driver_id: driverUuid, ...windows.previous }),
      ]);
      return { current: toCardMetrics(current), previous: toCardMetrics(previous) };
    },
    enabled: Boolean(driverUuid),
  });
}

/** Used/wasted donut split for the current month. */
export function useDriverFuelUsageQuery(driverUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelKey(scopeKey, driverUuid, "usage"),
    queryFn: async () => {
      // The split arrives as a single row now, not a one-row list.
      const row = await analyticsDriverFuelUsageEndpoint({
        driver_id: driverUuid,
        ...monthWindows().current,
      });
      return {
        used_pct: parseDecimalOrNull(row.used_pct),
        wasted_pct: parseDecimalOrNull(row.wasted_pct),
      };
    },
    enabled: Boolean(driverUuid),
  });
}

/** How many trailing weeks the cost/efficiency chart plots. */
const CHART_WEEKS = 12;

/** Weekly cost-vs-efficiency series, decimal strings parsed for the chart. */
export function useDriverFuelCostEfficiencyQuery(driverUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelKey(scopeKey, driverUuid, "cost-efficiency"),
    queryFn: async () => {
      const rows = await analyticsDriverFuelCostVsEfficiencyEndpoint({
        driver_id: driverUuid,
        ...trailingWeeksWindow(CHART_WEEKS),
      });
      return rows.map((row) => ({
        week: row.week,
        fuel_cost: parseDecimal(row.fuel_cost),
        efficiency: parseDecimalOrNull(row.efficiency),
      }));
    },
    enabled: Boolean(driverUuid),
  });
}
