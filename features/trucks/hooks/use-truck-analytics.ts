"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { analyticsTruckSummaryCardsEndpoint } from "@/shared/api/generated/analytics/analytics";
import type { TruckSummaryRow } from "@/shared/api/generated/models";
import { monthWindows, trendPct, type WindowedRows } from "@/shared/lib/analytics-windows";

import { trucksKeys } from "../api/query-keys";

/**
 * Numeric view of `TruckSummaryRow` — the endpoint serializes money and
 * telematics figures as decimal strings; the cards do arithmetic on them.
 */
export interface TruckSummaryCards {
  current_mileage: number | null;
  fuel_economy_mpg: number | null;
  fuel_gallons: number;
  fuel_cost: number;
  fuel_cost_cpm: number | null;
  toll_cost: number;
  maintenance_cost: number;
  total_miles: number;
  loads_completed: number;
  loads_completed_value: number;
  claims_count: number;
  claims_cost: number;
  inspections_count: number;
  inspections_cost: number;
  overall_balance: number;
}

const parseOptional = (value: string | null | undefined): number | null =>
  value == null ? null : Number(value);

const toSummaryCards = (row: TruckSummaryRow): TruckSummaryCards => ({
  current_mileage: parseOptional(row.current_mileage),
  fuel_economy_mpg: parseOptional(row.fuel_economy_mpg),
  fuel_gallons: Number(row.fuel_gallons),
  fuel_cost: Number(row.fuel_cost),
  fuel_cost_cpm: parseOptional(row.fuel_cost_cpm),
  toll_cost: Number(row.toll_cost),
  maintenance_cost: Number(row.maintenance_cost),
  total_miles: Number(row.total_miles),
  loads_completed: row.loads_completed,
  loads_completed_value: Number(row.loads_completed_value),
  claims_count: row.claims_count,
  claims_cost: Number(row.claims_cost),
  inspections_count: row.inspections_count,
  inspections_cost: Number(row.inspections_cost),
  overall_balance: Number(row.overall_balance),
});

/**
 * Main tab stat cards (`GET /analytics/truck-summary-cards`): current calendar
 * month + the previous one in ONE cache entry, so a card and its "vs last
 * month" caption never disagree.
 */
export function useTruckSummaryCardsQuery(truckUuid: string) {
  const scopeKey = useScopeKey();
  // `/analytics/*` is its own domain — a member who may read the vehicle need not hold it.
  const canReadAnalytics = useCan(PERMISSIONS.ANALYTICS_READ);

  return useQuery({
    queryKey: [...trucksKeys.detail(scopeKey, truckUuid), "analytics", "summary-cards"],
    queryFn: async (): Promise<WindowedRows<TruckSummaryCards>> => {
      const windows = monthWindows();
      // The endpoint aggregates to a single object per window, not a one-row array.
      const [current, previous] = await Promise.all([
        analyticsTruckSummaryCardsEndpoint({ truck_id: truckUuid, ...windows.current }),
        analyticsTruckSummaryCardsEndpoint({ truck_id: truckUuid, ...windows.previous }),
      ]);
      return { current: toSummaryCards(current), previous: toSummaryCards(previous) };
    },
    enabled: Boolean(scopeKey && truckUuid) && canReadAnalytics,
  });
}

// Consumers pull the caption math alongside the query.
export { trendPct };
export type { WindowedRows };
