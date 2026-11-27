import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import {
  accountingArFeesCreateFee,
  accountingArFeesUpdateFee,
  accountingArFeesDeleteFee,
} from "@/shared/api/generated/accounting-—-ar-fees/accounting-—-ar-fees";
import { arLoadFeesKeys } from "../api/query-keys";
import type { ArLoadFeeCreate, ArLoadFeeUpdate } from "@/shared/api/generated/models";
import { invalidateArLoadFeeCaches } from "../lib/invalidate-ar-load-fee-caches";

type ArLoadFeeMutationContext = {
  loadUuid: string;
  /** The line's own uuid, so its detail cache is refreshed even while pending. */
  invoiceUuid?: string | null;
  batchUuid?: string | null;
};

export const useCreateArLoadFeeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      loadUuid,
      data,
    }: ArLoadFeeMutationContext & {
      data: ArLoadFeeCreate;
    }) => accountingArFeesCreateFee(loadUuid, data),
    onSuccess: async (_fee, variables) => {
      await invalidateArLoadFeeCaches(queryClient, scopeKey, {
        loadUuid: variables.loadUuid,
        invoiceUuid: variables.invoiceUuid,
        batchUuid: variables.batchUuid,
      });
    },
  });
};

export const useUpdateArLoadFeeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      loadUuid,
      feeUuid,
      data,
    }: ArLoadFeeMutationContext & {
      feeUuid: string;
      data: ArLoadFeeUpdate;
    }) => accountingArFeesUpdateFee(loadUuid, feeUuid, data),
    onSuccess: async (updated, variables) => {
      queryClient.setQueryData(
        arLoadFeesKeys.detail(scopeKey, variables.loadUuid, variables.feeUuid),
        updated,
      );
      await invalidateArLoadFeeCaches(queryClient, scopeKey, {
        loadUuid: variables.loadUuid,
        invoiceUuid: variables.invoiceUuid,
        batchUuid: variables.batchUuid,
      });
    },
  });
};

export const useDeleteArLoadFeeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      loadUuid,
      feeUuid,
    }: ArLoadFeeMutationContext & {
      feeUuid: string;
    }) => accountingArFeesDeleteFee(loadUuid, feeUuid),
    onSuccess: async (_void, variables) => {
      queryClient.removeQueries({
        queryKey: arLoadFeesKeys.detail(scopeKey, variables.loadUuid, variables.feeUuid),
      });
      await invalidateArLoadFeeCaches(queryClient, scopeKey, {
        loadUuid: variables.loadUuid,
        invoiceUuid: variables.invoiceUuid,
        batchUuid: variables.batchUuid,
      });
    },
  });
};
