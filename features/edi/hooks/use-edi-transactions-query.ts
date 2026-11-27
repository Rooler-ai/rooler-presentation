"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type { EdiListEdiTransactionsParams } from "@/shared/api/generated/models";

import { ediTransactionsApi } from "../api/transactions";
import { ediTransactionsKeys } from "../api/query-keys";

export type EdiTransactionsQueryParams = Omit<EdiListEdiTransactionsParams, "page">;

/** The document ledger — filterable across all four status tracks. */
export function useInfiniteEdiTransactionsQuery(params: EdiTransactionsQueryParams = {}) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  return useInfiniteListQuery({
    queryKey: ediTransactionsKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) => ediTransactionsApi.listEdiTransactions({ ...params, page, limit }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
}
