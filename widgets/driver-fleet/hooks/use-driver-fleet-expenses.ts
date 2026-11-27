"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { analyticsDriverFleetExpensesEndpoint } from "@/shared/api/generated/analytics/analytics";
import { monthWindows } from "@/shared/lib/analytics-windows";

/** Decimal string → number; the API's pattern guarantees the format, the guard catches regressions. */
const parseCost = (value: string): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Per-work-order expense rows for the current month's chart. The endpoint now
 * sends `total_cost` as a decimal string — parsed to a number here so the
 * chart keeps summing plain figures.
 */
export function useDriverFleetExpensesQuery(driverUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ["drivers", scopeKey, "analytics", driverUuid, "fleet-expenses"] as const,
    queryFn: async () => {
      const rows = await analyticsDriverFleetExpensesEndpoint({
        driver_id: driverUuid,
        ...monthWindows().current,
      });
      return rows.map((row) => ({ ...row, total_cost: parseCost(row.total_cost) }));
    },
    enabled: Boolean(driverUuid),
  });
}
