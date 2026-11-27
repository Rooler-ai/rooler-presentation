"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetIssuesApi } from "../api/requests";
import { fleetIssuesKeys } from "../api/query-keys";

export interface IssueCountsParams {
  search?: string;
  /** Same filter string as the list (the active tab's filters). */
  filters?: string;
  /** Skip the request (e.g. for an inert tab). Defaults to enabled. */
  enabled?: boolean;
}

/** Footer chip counts (upcoming / due_soon / expiry / total) across the filtered set. */
export function useIssueCountsQuery(params: IssueCountsParams = {}) {
  const scopeKey = useScopeKey();
  const enabled = params.enabled ?? true;

  return useQuery({
    queryKey: fleetIssuesKeys.counts(scopeKey, params),
    queryFn: () =>
      fleetIssuesApi.counts({
        search: params.search || undefined,
        filters: params.filters || undefined,
      }),
    enabled: Boolean(scopeKey) && enabled,
  });
}
