"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { hrOnboardingApi } from "../api/requests";
import { hrOnboardingKeys } from "../api/query-keys";

export interface OnboardingProcessesQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_LIMIT = 50;

export function useInfiniteOnboardingProcessesQuery(params: OnboardingProcessesQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: hrOnboardingKeys.list(scopeKey, params),
    queryFn: (page) =>
      hrOnboardingApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: Boolean(scopeKey),
  });
}
