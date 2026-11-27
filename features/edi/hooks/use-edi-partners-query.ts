"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type { EdiListEdiPartnersParams } from "@/shared/api/generated/models";

import { ediPartnersApi } from "../api/partners";
import { ediPartnersKeys } from "../api/query-keys";

export type EdiPartnersQueryParams = Omit<EdiListEdiPartnersParams, "page">;

export function useInfiniteEdiPartnersQuery(params: EdiPartnersQueryParams = {}) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  return useInfiniteListQuery({
    queryKey: ediPartnersKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) => ediPartnersApi.listEdiPartners({ ...params, page, limit }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
}
