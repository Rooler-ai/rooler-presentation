"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { analyticsTrailerSummaryCardsEndpoint } from "@/shared/api/generated/analytics/analytics";
import type { TrailerSummaryRow } from "@/shared/api/generated/models";
import { monthWindows, trendPct, type WindowedRows } from "@/shared/lib/analytics-windows";

import { trailersKeys } from "../api/query-keys";

/**
 * Numeric view of `TrailerSummaryRow` — the endpoint serializes money and
 * mileage figures as decimal strings; the cards do arithmetic on them.
 */
export interface TrailerSummaryCards {
  total_miles: number;
  maintenance_cost: number;
  safety_cases: number;
  safety_cost: number;
  overall_balance: number;
}

const toSummaryCards = (row: TrailerSummaryRow): TrailerSummaryCards => ({
  total_miles: Number(row.total_miles),
  maintenance_cost: Number(row.maintenance_cost),
  safety_cases: row.safety_cases,
  safety_cost: Number(row.safety_cost),
  overall_balance: Number(row.overall_balance),
});

/**
 * Main tab stat cards (`GET /analytics/trailer-summary-cards`): current
 * calendar month + the previous one in ONE cache entry, so a card and its
 * "vs last month" caption never disagree. The truck's twin, on the trailer's
 * own — and deliberately narrower — row.
 */
export function useTrailerSummaryCardsQuery(trailerUuid: string) {
  const scopeKey = useScopeKey();
  // `/analytics/*` is its own domain — a member who may read the vehicle need not hold it.
  const canReadAnalytics = useCan(PERMISSIONS.ANALYTICS_READ);

  return useQuery({
    queryKey: [...trailersKeys.detail(scopeKey, trailerUuid), "analytics", "summary-cards"],
    queryFn: async (): Promise<WindowedRows<TrailerSummaryCards>> => {
      const windows = monthWindows();
      // The endpoint aggregates to a single object per window, not a one-row array.
      const [current, previous] = await Promise.all([
        analyticsTrailerSummaryCardsEndpoint({ trailer_id: trailerUuid, ...windows.current }),
        analyticsTrailerSummaryCardsEndpoint({ trailer_id: trailerUuid, ...windows.previous }),
      ]);
      return { current: toSummaryCards(current), previous: toSummaryCards(previous) };
    },
    enabled: Boolean(scopeKey && trailerUuid) && canReadAnalytics,
  });
}

// Consumers pull the caption math alongside the query.
export { trendPct };
export type { WindowedRows };
