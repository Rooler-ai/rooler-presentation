"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { reportsGetPnlReportEndpoint } from "@/shared/api/generated/reports/reports";
import type { ReportsGetPnlReportEndpointParams } from "@/shared/api/generated/models";

import { pnlReportKeys } from "../api/query-keys";

/**
 * P&L report — a pure aggregate, not a paginated list: one row per
 * driver/dispatcher/truck for the whole `[start_date, end_date]` window, so
 * the full result always fits in one response. `start_date`/`end_date` are
 * required by the endpoint (400s without them) — held off until both are set.
 */
export function usePnlReportQuery(params: ReportsGetPnlReportEndpointParams) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: pnlReportKeys.list(scopeKey, params),
    queryFn: () => reportsGetPnlReportEndpoint(params),
    enabled: Boolean(scopeKey) && Boolean(params.start_date) && Boolean(params.end_date),
  });
}
