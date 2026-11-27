import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { billsApi } from "../api/bills-requests";
import { billsBatchesKeys, billsKeys } from "../api/query-keys";
import type {
  BillCreate,
  BillRead,
  BillStatusChange,
  BillUpdate,
} from "@/shared/api/generated/models";

/** Bills live inside a batch, so every write refreshes the batch's bill list + the batch detail (counts/totals). */
function useInvalidateBillScope() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (batchUuid: string) => {
    void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.bills(scopeKey, batchUuid) });
    void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.detail(scopeKey, batchUuid) });
  };
}

export function useCreateBillMutation() {
  const invalidate = useInvalidateBillScope();
  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: BillCreate }) =>
      billsApi.create(batchUuid, data),
    onSuccess: (_created, variables) => invalidate(variables.batchUuid),
  });
}

export function useUpdateBillMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateBillScope();
  return useMutation({
    mutationFn: ({ billUuid, data }: { billUuid: string; batchUuid: string; data: BillUpdate }) =>
      billsApi.patch(billUuid, data),
    onSuccess: (updated: BillRead, variables) => {
      queryClient.setQueryData(billsKeys.detail(scopeKey, variables.billUuid), updated);
      invalidate(variables.batchUuid);
    },
  });
}

export function useDeleteBillMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateBillScope();
  return useMutation({
    mutationFn: ({ billUuid }: { billUuid: string; batchUuid: string }) =>
      billsApi.remove(billUuid),
    onSuccess: (_result, variables) => {
      queryClient.removeQueries({ queryKey: billsKeys.detail(scopeKey, variables.billUuid) });
      invalidate(variables.batchUuid);
    },
  });
}

export function useTransitionBillMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateBillScope();
  return useMutation({
    mutationFn: ({
      billUuid,
      data,
    }: {
      billUuid: string;
      batchUuid: string;
      data: BillStatusChange;
    }) => billsApi.transition(billUuid, data),
    onSuccess: (updated: BillRead, variables) => {
      queryClient.setQueryData(billsKeys.detail(scopeKey, variables.billUuid), updated);
      invalidate(variables.batchUuid);
    },
  });
}

/** Release a lock without touching status. `BillRead` doesn't expose
 * `is_locked` yet, so this is offered unconditionally on a pending bill — a
 * no-op if nothing is locked, same as the driver-payroll-line counterpart. */
export function useUnlockBillMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateBillScope();
  return useMutation({
    mutationFn: ({ billUuid }: { billUuid: string; batchUuid: string }) =>
      billsApi.unlock(billUuid),
    onSuccess: (updated: BillRead, variables) => {
      queryClient.setQueryData(billsKeys.detail(scopeKey, variables.billUuid), updated);
      invalidate(variables.batchUuid);
    },
  });
}
