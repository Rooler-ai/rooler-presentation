"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetMaintenanceApi } from "../api/requests";
import { fleetMaintenanceKeys } from "../api/query-keys";

export interface MaintenanceCountsParams {
  search?: string;
  filters?: string;
}

/** Footer chip counts (upcoming / due_soon / expiry / total) across the filtered set. */
export function useMaintenanceCountsQuery(params: MaintenanceCountsParams = {}) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fleetMaintenanceKeys.counts(scopeKey, params),
    queryFn: () =>
      fleetMaintenanceApi.counts({
        search: params.search || undefined,
        filters: params.filters || undefined,
      }),
    enabled: Boolean(scopeKey),
  });
}
