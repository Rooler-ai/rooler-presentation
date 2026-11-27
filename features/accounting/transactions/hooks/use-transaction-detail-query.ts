"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { accountingLedgerTransactionsGet } from "@/shared/api/generated/accounting-—-ledger-transactions/accounting-—-ledger-transactions";

import { transactionKeys } from "../api/query-keys";

/**
 * Single ledger transaction for the detail drawer. Disabled until a row is
 * selected (`transactionUuid` non-null) so opening the drawer triggers the
 * `GET /accounting/ledger/transactions/{uuid}` request and React Query caches
 * it per uuid.
 */
export const useTransactionDetailQuery = (transactionUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: transactionKeys.detail(scopeKey, transactionUuid ?? ""),
    queryFn: () => accountingLedgerTransactionsGet(transactionUuid as string),
    enabled: Boolean(scopeKey && transactionUuid),
  });
};
