"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { hrLeaveRequestsApi } from "../api/requests";
import { hrLeaveRequestsKeys } from "../api/query-keys";

export interface LeaveRequestsQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_LIMIT = 50;

export function useInfiniteLeaveRequestsQuery(params: LeaveRequestsQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: hrLeaveRequestsKeys.list(scopeKey, params),
    queryFn: (page) =>
      hrLeaveRequestsApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: Boolean(scopeKey),
  });
}
