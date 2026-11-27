"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { fleetMaintenanceApi } from "../api/requests";
import { fleetMaintenanceKeys } from "../api/query-keys";
import { mapApiMaintenanceToRow } from "../model/maintenance-row";
import type { DisplayStatus } from "../model/types";

export interface MaintenanceQueryParams {
  search?: string;
  /** JSON filter string (from query-filters). */
  filters?: string;
  /** Comma-separated sort param (field:dir). */
  sort?: string;
  /** First-class due-state filter (upcoming / due_soon / expiry). */
  dueState?: DisplayStatus;
}

const PAGE_LIMIT = 50;

export function useInfiniteMaintenanceQuery(params: MaintenanceQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: fleetMaintenanceKeys.list(scopeKey, params),
    queryFn: (page) =>
      fleetMaintenanceApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        due_state: params.dueState || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    mapPage: (p) => (p.items ?? []).map(mapApiMaintenanceToRow),
    enabled: Boolean(scopeKey),
  });
}
