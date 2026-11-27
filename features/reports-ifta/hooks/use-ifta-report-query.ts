"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { reportsGetIftaReportEndpoint } from "@/shared/api/generated/reports/reports";
import type { ReportsGetIftaReportEndpointParams } from "@/shared/api/generated/models";

import { iftaReportKeys } from "../api/query-keys";

/**
 * IFTA report — a pure aggregate (state breakdown + company totals) for
 * `[start_date, end_date]`, not a list. Required by the endpoint (400s
 * without them) — held off until both dates are set.
 */
export function useIftaReportQuery(params: ReportsGetIftaReportEndpointParams) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: iftaReportKeys.list(scopeKey, params),
    queryFn: () => reportsGetIftaReportEndpoint(params),
    enabled: Boolean(scopeKey) && Boolean(params.start_date) && Boolean(params.end_date),
  });
}
