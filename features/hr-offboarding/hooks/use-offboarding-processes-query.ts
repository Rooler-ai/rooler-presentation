"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { hrOffboardingApi } from "../api/requests";
import { hrOffboardingKeys } from "../api/query-keys";

export interface OffboardingProcessesQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_LIMIT = 50;

export function useInfiniteOffboardingProcessesQuery(params: OffboardingProcessesQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: hrOffboardingKeys.list(scopeKey, params),
    queryFn: (page) =>
      hrOffboardingApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: Boolean(scopeKey),
  });
}
