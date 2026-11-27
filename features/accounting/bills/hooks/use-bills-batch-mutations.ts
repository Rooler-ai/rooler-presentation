import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { billsBatchesApi } from "../api/bills-requests";
import { billsBatchesKeys } from "../api/query-keys";
import type {
  BillsBatchCreate,
  BillsBatchRead,
  BillsBatchStatusChange,
  BillsBatchUpdate,
} from "@/shared/api/generated/models";

export function useCreateBillsBatchMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: BillsBatchCreate) => billsBatchesApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.all(scopeKey) });
    },
  });
}

export function useUpdateBillsBatchMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: BillsBatchUpdate }) =>
      billsBatchesApi.patch(batchUuid, data),
    onSuccess: (updated: BillsBatchRead, variables) => {
      queryClient.setQueryData(billsBatchesKeys.detail(scopeKey, variables.batchUuid), updated);
      void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.all(scopeKey) });
    },
  });
}

export function useDeleteBillsBatchMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (batchUuid: string) => billsBatchesApi.remove(batchUuid),
    onSuccess: (_result, batchUuid) => {
      queryClient.removeQueries({ queryKey: billsBatchesKeys.detail(scopeKey, batchUuid) });
      queryClient.removeQueries({ queryKey: billsBatchesKeys.bills(scopeKey, batchUuid) });
      void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.all(scopeKey) });
    },
  });
}

export function useTransitionBillsBatchMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: BillsBatchStatusChange }) =>
      billsBatchesApi.transition(batchUuid, data),
    onSuccess: (updated: BillsBatchRead, variables) => {
      queryClient.setQueryData(billsBatchesKeys.detail(scopeKey, variables.batchUuid), updated);
      void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.all(scopeKey) });
    },
  });
}
