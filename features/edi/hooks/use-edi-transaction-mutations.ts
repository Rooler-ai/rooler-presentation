"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediTransactionsApi } from "../api/transactions";
import { ediTransactionsKeys } from "../api/query-keys";

const useInvalidateEdiTransactions = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: ediTransactionsKeys.all(scopeKey) });
};

/** Re-polls Orderful for the three mirrored tracks. Inline, idempotent. */
export function useRefreshEdiTransactionMutation() {
  const invalidate = useInvalidateEdiTransactions();
  return useMutation({
    mutationFn: (uuid: string) => ediTransactionsApi.refreshEdiTransaction(uuid),
    onSuccess: invalidate,
  });
}

/** Re-queues our own processing. Async (`202`) — invalidate rather than expect a result. */
export function useRetryEdiTransactionMutation() {
  const invalidate = useInvalidateEdiTransactions();
  return useMutation({
    mutationFn: (uuid: string) => ediTransactionsApi.retryEdiTransaction(uuid),
    onSuccess: invalidate,
  });
}
