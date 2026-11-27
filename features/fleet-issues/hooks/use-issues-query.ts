"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { fleetIssuesApi } from "../api/requests";
import { fleetIssuesKeys } from "../api/query-keys";
import { mapApiIssueToRow } from "../model/issue-row";

export interface IssuesQueryParams {
  search?: string;
  /** JSON filter string (from query-filters + active tab). */
  filters?: string;
  /** Comma-separated sort param (field:dir). */
  sort?: string;
  /** Skip the request (e.g. for an inert tab). Defaults to enabled. */
  enabled?: boolean;
}

const PAGE_LIMIT = 50;

export function useInfiniteIssuesQuery(params: IssuesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const enabled = params.enabled ?? true;

  return useInfiniteListQuery({
    queryKey: fleetIssuesKeys.list(scopeKey, params),
    queryFn: (page) =>
      fleetIssuesApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    mapPage: (p) => (p.items ?? []).map(mapApiIssueToRow),
    enabled: Boolean(scopeKey) && enabled,
  });
}
