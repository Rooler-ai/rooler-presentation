"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type { EdiListSetupRequestsParams } from "@/shared/api/generated/models";

import { ediSetupRequestsApi } from "../api/setup-requests";
import { ediSetupRequestsKeys } from "../api/query-keys";

export type EdiSetupRequestsQueryParams = Omit<EdiListSetupRequestsParams, "page">;

export function useInfiniteEdiSetupRequestsQuery(params: EdiSetupRequestsQueryParams = {}) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  return useInfiniteListQuery({
    queryKey: ediSetupRequestsKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) => ediSetupRequestsApi.listEdiSetupRequests({ ...params, page, limit }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
}
