"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type { EdiListTendersParams } from "@/shared/api/generated/models";

import { ediTendersApi } from "../api/tenders";
import { ediTendersKeys } from "../api/query-keys";

export type EdiTendersQueryParams = Omit<EdiListTendersParams, "page">;

export function useInfiniteEdiTendersQuery(params: EdiTendersQueryParams = {}) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  return useInfiniteListQuery({
    queryKey: ediTendersKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) => ediTendersApi.listEdiTenders({ ...params, page, limit }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
}
