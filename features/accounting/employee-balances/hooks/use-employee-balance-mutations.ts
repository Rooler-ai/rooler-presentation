import { useMutation, useQueryClient } from "@tanstack/react-query";

import { employeePayKeys } from "@/entities/employee";
import {
  EmployeeBalanceUpdateStatus,
  type EmployeeBalanceCreate,
  type EmployeeBalanceDetail,
  type EmployeeBalanceUpdate,
} from "@/shared/api/generated/models";
import { isRefusedWriteError } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";

import { employeeBalancesApi } from "../api/employee-balances";
import { employeeBalanceKeys } from "../api/query-keys";

/** `["accounting", "employee-pay"]` — every scope's pay sheet, runs and statements. */
const employeePayRoot = () => employeePayKeys.all(null).slice(0, 2);

/**
 * Refresh everything a balance write changes: every scope's balances, and the
 * employee pay caches — closing or deleting a balance takes its installment
 * charges off the unsettled statements, and a new installment amount is what
 * the next statement gets.
 */
const useInvalidateBalanceReads = () => {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: employeeBalanceKeys.root() });
    void queryClient.invalidateQueries({ queryKey: employeePayRoot() });
  };
};

/**
 * A refused write (403 / 404 / 409 — an installment was settled meanwhile, the
 * balance was paid off, it is the viewer's own) means the balance on screen is
 * older than the server's: read it again, so the action that was just refused
 * is offered no more.
 */
const useRefreshAfterRefusal = () => {
  const invalidate = useInvalidateBalanceReads();
  return (error: unknown) => {
    if (isRefusedWriteError(error)) invalidate();
  };
};

/** Cache the fresh detail, then invalidate every read. */
const useApplyBalanceWrite = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateBalanceReads();

  return (updated: EmployeeBalanceDetail) => {
    queryClient.setQueryData(employeeBalanceKeys.detail(scopeKey, updated.uuid), updated);
    invalidate();
  };
};

export const useCreateEmployeeBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  const onError = useRefreshAfterRefusal();
  return useMutation({
    mutationFn: (data: EmployeeBalanceCreate) => employeeBalancesApi.create(data),
    onSuccess: apply,
    onError,
  });
};

export const useUpdateEmployeeBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  const onError = useRefreshAfterRefusal();
  return useMutation({
    mutationFn: ({ balanceUuid, data }: { balanceUuid: string; data: EmployeeBalanceUpdate }) =>
      employeeBalancesApi.patch(balanceUuid, data),
    onSuccess: apply,
    onError,
  });
};

/** `status: "closed"` — stops the installments and writes off what is left. */
export const useCloseEmployeeBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  const onError = useRefreshAfterRefusal();
  return useMutation({
    mutationFn: (balanceUuid: string) =>
      employeeBalancesApi.patch(balanceUuid, { status: EmployeeBalanceUpdateStatus.closed }),
    onSuccess: apply,
    onError,
  });
};

/** `status: "open"` — resumes the installments (`409 paid_off` when nothing is left). */
export const useReopenEmployeeBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  const onError = useRefreshAfterRefusal();
  return useMutation({
    mutationFn: (balanceUuid: string) =>
      employeeBalancesApi.patch(balanceUuid, { status: EmployeeBalanceUpdateStatus.open }),
    onSuccess: apply,
    onError,
  });
};

export const useDeleteEmployeeBalanceMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const onError = useRefreshAfterRefusal();
  return useMutation({
    mutationFn: (balanceUuid: string) => employeeBalancesApi.remove(balanceUuid),
    onSuccess: (_void, balanceUuid) => {
      // The balance is gone, and its page is still mounted until the caller
      // navigates away: removing or invalidating its own read here makes that
      // page ask for it once more and get a 404. So every other read is
      // refreshed, and the dead entry is left to be collected unobserved.
      const gone = JSON.stringify(employeeBalanceKeys.detail(scopeKey, balanceUuid));
      void queryClient.invalidateQueries({
        queryKey: employeeBalanceKeys.root(),
        predicate: (query) => JSON.stringify(query.queryKey) !== gone,
      });
      void queryClient.invalidateQueries({ queryKey: employeePayRoot() });
    },
    onError,
  });
};
