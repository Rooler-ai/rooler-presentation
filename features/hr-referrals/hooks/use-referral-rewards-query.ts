"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { hrReferralsApi } from "../api/requests";
import { hrReferralsKeys } from "../api/query-keys";

export interface ReferralRewardsQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_LIMIT = 50;

export function useInfiniteReferralRewardsQuery(params: ReferralRewardsQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: hrReferralsKeys.list(scopeKey, params),
    queryFn: (page) =>
      hrReferralsApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: Boolean(scopeKey),
  });
}
