import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import type { ArBulkPaymentCreateRequest } from "@/shared/api/generated/models";

import { accountingArPaymentsBulkCreatePayments } from "@/shared/api/generated/accounting-—-ar-payments/accounting-—-ar-payments";
import { arBatchesKeys, arLoadPaymentsKeys, arLoadsBoardRootKey } from "../api/query-keys";
import { broadcastArBatchChange } from "../lib/ar-batch-sync-channel";

export type RegisterArBatchLoadPaymentsInput = {
  batchUuid: string;
  /** Load UUIDs touched by the bulk request — for cache invalidation. */
  loadUuids: string[];
  body: ArBulkPaymentCreateRequest;
};

const invalidateAfterBulkPayments = async (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  batchUuid: string,
  loadUuids: string[],
) => {
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({
      queryKey: arBatchesKeys.loads(scopeKey, batchUuid),
    }),
    // Line details are keyed by invoice uuid now, and a bulk registration spans
    // many of them — invalidate the whole prefix rather than naming each.
    queryClient.invalidateQueries({
      queryKey: arBatchesKeys.invoiceDetails(scopeKey),
    }),
    queryClient.invalidateQueries({
      queryKey: arBatchesKeys.detail(scopeKey, batchUuid),
    }),
    queryClient.invalidateQueries({
      queryKey: arBatchesKeys.all(scopeKey),
    }),
    queryClient.invalidateQueries({
      queryKey: arLoadsBoardRootKey(scopeKey),
    }),
  ];

  for (const loadUuid of loadUuids) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: arLoadPaymentsKeys.all(scopeKey, loadUuid),
      }),
    );
  }

  await Promise.all(tasks);
};

export const useRegisterArBatchLoadPaymentsMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async (input: RegisterArBatchLoadPaymentsInput): Promise<void> => {
      await accountingArPaymentsBulkCreatePayments(input.body);
    },
    onSuccess: async (_data, variables) => {
      await invalidateAfterBulkPayments(
        queryClient,
        scopeKey,
        variables.batchUuid,
        variables.loadUuids,
      );
      broadcastArBatchChange(variables.batchUuid);
    },
  });
};
