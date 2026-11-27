"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { hrCandidatesApi } from "../api/requests";
import { hrCandidatesKeys } from "../api/query-keys";
import { mapApiCandidateToRow } from "../model/candidate-row";

export interface CandidatesQueryParams {
  search?: string;
  /** JSON filter string (from query-filters). */
  filters?: string;
  /** Comma-separated sort param (field:dir). */
  sort?: string;
  /** Page size; defaults to 50 (the backend caps it at 200). */
  limit?: number;
  enabled?: boolean;
}

const PAGE_LIMIT = 50;

export function useInfiniteCandidatesQuery(params: CandidatesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const enabled = params.enabled ?? true;

  return useInfiniteListQuery({
    queryKey: hrCandidatesKeys.list(scopeKey, params),
    queryFn: (page) =>
      hrCandidatesApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: params.limit ?? PAGE_LIMIT,
      }),
    mapPage: (p) => (p.items ?? []).map(mapApiCandidateToRow),
    enabled: Boolean(scopeKey) && enabled,
    // The clock moves `over_time_limit` and some viewers get no realtime signal
    // (`useCandidatesBoardRealtime`): a stale read refetches when the window regains focus.
    refetchOnWindowFocus: true,
  });
}
