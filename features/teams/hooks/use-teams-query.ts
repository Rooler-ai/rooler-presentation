"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { teamsApi } from "../api/requests";
import { teamKeys } from "../api/query-keys";

export interface TeamsQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_LIMIT = 50;

/** Infinite, page-based list of teams flattened into rows (`members` is null on rows). */
export function useInfiniteTeamsQuery(params: TeamsQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: teamKeys.list(scopeKey, params),
    queryFn: (page) =>
      teamsApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: Boolean(scopeKey),
  });
}
