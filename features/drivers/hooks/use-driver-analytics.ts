"use client";

import { useQuery } from "@tanstack/react-query";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useScopeKey } from "@/shared/tenancy";
import {
  monthWindows,
  trailingWeeksWindow,
  trendPct,
  type WindowedRows,
} from "@/shared/lib/analytics-windows";
import {
  analyticsDriverDetailCardsEndpoint,
  analyticsDriverHrCardsEndpoint,
  analyticsDriverWeeklyEarningsEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type { DriverHrRow, DriverOverviewRow } from "@/shared/api/generated/models";
import type { QueryScope } from "@/shared/api/create-query-keys";

import { driversKeys } from "../api/query-keys";

const analyticsKey = (scopeKey: QueryScope, driverUuid: string, section: string) =>
  [...driversKeys.all(scopeKey), "analytics", driverUuid, section] as const;

/** Main tab stat cards (`GET /analytics/driver-detail-cards`). */
export function useDriverDetailCardsQuery(driverUuid: string) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.ANALYTICS_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: analyticsKey(scopeKey, driverUuid, "detail-cards"),
    queryFn: async (): Promise<WindowedRows<DriverOverviewRow>> => {
      const windows = monthWindows();
      // The endpoint aggregates to a single object per window, not a one-row array.
      const [current, previous] = await Promise.all([
        analyticsDriverDetailCardsEndpoint({ driver_id: driverUuid, ...windows.current }),
        analyticsDriverDetailCardsEndpoint({ driver_id: driverUuid, ...windows.previous }),
      ]);
      return { current, previous };
    },
    enabled: canRead && Boolean(scopeKey && driverUuid),
  });
}

/** HR tab card aggregates — used for the two trend captions. */
export function useDriverHrCardsQuery(driverUuid: string) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.ANALYTICS_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: analyticsKey(scopeKey, driverUuid, "hr-cards"),
    queryFn: async (): Promise<WindowedRows<DriverHrRow>> => {
      const windows = monthWindows();
      // Single aggregate object per window, not a one-row array.
      const [current, previous] = await Promise.all([
        analyticsDriverHrCardsEndpoint({ driver_id: driverUuid, ...windows.current }),
        analyticsDriverHrCardsEndpoint({ driver_id: driverUuid, ...windows.previous }),
      ]);
      return { current, previous };
    },
    enabled: canRead && Boolean(scopeKey && driverUuid),
  });
}

/** How many trailing weeks the earnings chart plots. */
const EARNINGS_WEEKS = 12;

/** Weekly earnings series (`GET /analytics/driver-weekly-earnings`). */
export function useDriverWeeklyEarningsQuery(driverUuid: string) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.ANALYTICS_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: analyticsKey(scopeKey, driverUuid, "weekly-earnings"),
    queryFn: () =>
      analyticsDriverWeeklyEarningsEndpoint({
        driver_id: driverUuid,
        ...trailingWeeksWindow(EARNINGS_WEEKS),
      }),
    enabled: canRead && Boolean(scopeKey && driverUuid),
  });
}

// Consumers pull the caption math alongside the queries.
export { trendPct };
export type { WindowedRows };
