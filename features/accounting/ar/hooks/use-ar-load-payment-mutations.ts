import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import {
  accountingArPaymentsCreatePayment,
  accountingArPaymentsUpdatePayment,
  accountingArPaymentsDeletePayment,
} from "@/shared/api/generated/accounting-—-ar-payments/accounting-—-ar-payments";
import { arLoadPaymentsKeys } from "../api/query-keys";
import type {
  ArLoadPaymentCreate,
  PageArLoadPaymentRead,
  ArLoadPaymentRead,
  ArLoadPaymentUpdate,
} from "@/shared/api/generated/models";
import { invalidateArLoadPaymentCaches } from "../lib/invalidate-ar-load-payment-caches";

type ArLoadPaymentMutationContext = {
  loadUuid: string;
  /** The line's own uuid, so its detail cache is refreshed even while pending. */
  invoiceUuid?: string | null;
  batchUuid?: string | null;
};

const replaceArLoadPaymentInListResponse = (
  old: PageArLoadPaymentRead | undefined,
  updated: ArLoadPaymentRead,
): PageArLoadPaymentRead | undefined => {
  if (!old) return old;
  return {
    ...old,
    items: (old.items ?? []).map((item) => (item.uuid === updated.uuid ? updated : item)),
  };
};

export const useCreateArLoadPaymentMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      loadUuid,
      data,
    }: ArLoadPaymentMutationContext & {
      data: ArLoadPaymentCreate;
    }) => accountingArPaymentsCreatePayment(loadUuid, data),
    onSuccess: async (_payment, variables) => {
      await invalidateArLoadPaymentCaches(queryClient, scopeKey, {
        loadUuid: variables.loadUuid,
        invoiceUuid: variables.invoiceUuid,
        batchUuid: variables.batchUuid,
      });
    },
  });
};

export const useUpdateArLoadPaymentMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      loadUuid,
      paymentUuid,
      data,
    }: ArLoadPaymentMutationContext & {
      paymentUuid: string;
      data: ArLoadPaymentUpdate;
    }) => accountingArPaymentsUpdatePayment(loadUuid, paymentUuid, data),
    onSuccess: async (updated, variables) => {
      queryClient.setQueryData(
        arLoadPaymentsKeys.detail(scopeKey, variables.loadUuid, variables.paymentUuid),
        updated,
      );
      queryClient.setQueriesData<PageArLoadPaymentRead>(
        { queryKey: arLoadPaymentsKeys.lists(scopeKey, variables.loadUuid) },
        (old) => replaceArLoadPaymentInListResponse(old, updated),
      );
      await invalidateArLoadPaymentCaches(queryClient, scopeKey, {
        loadUuid: variables.loadUuid,
        invoiceUuid: variables.invoiceUuid,
        batchUuid: variables.batchUuid,
      });
    },
  });
};

export const useDeleteArLoadPaymentMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      loadUuid,
      paymentUuid,
    }: ArLoadPaymentMutationContext & {
      paymentUuid: string;
    }) => accountingArPaymentsDeletePayment(loadUuid, paymentUuid),
    onSuccess: async (_void, variables) => {
      queryClient.removeQueries({
        queryKey: arLoadPaymentsKeys.detail(scopeKey, variables.loadUuid, variables.paymentUuid),
      });
      await invalidateArLoadPaymentCaches(queryClient, scopeKey, {
        loadUuid: variables.loadUuid,
        invoiceUuid: variables.invoiceUuid,
        batchUuid: variables.batchUuid,
      });
    },
  });
};
