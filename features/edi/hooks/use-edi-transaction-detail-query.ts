"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediTransactionsApi } from "../api/transactions";
import { ediTransactionsKeys } from "../api/query-keys";

/** Includes the raw payload — the thing you read when a partner disputes. */
export function useEdiTransactionDetailQuery(transactionUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ediTransactionsKeys.detail(scopeKey, transactionUuid ?? ""),
    queryFn: () => ediTransactionsApi.getEdiTransaction(transactionUuid as string),
    enabled: Boolean(scopeKey && transactionUuid),
  });
}
