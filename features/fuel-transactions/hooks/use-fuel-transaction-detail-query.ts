"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fuelTransactionsGet } from "@/shared/api/generated/fuel-transactions/fuel-transactions";

import { fuelTransactionKeys } from "../api/query-keys";

/** Single fuel purchase for the detail drawer; disabled until a row is selected. */
export const useFuelTransactionDetailQuery = (txnUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelTransactionKeys.detail(scopeKey, txnUuid ?? ""),
    queryFn: () => fuelTransactionsGet(txnUuid as string),
    enabled: Boolean(scopeKey && txnUuid),
  });
};
