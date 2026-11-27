import { useMutation, useQueryClient } from "@tanstack/react-query";

import type {
  BalanceCreate,
  BalanceRead,
  BalanceReturn,
  BalanceUpdate,
} from "@/shared/api/generated/models";

import { apDriverBalancesApi } from "../api/ap-driver-balances";
import { apDriverBalancesKeys, apInstallmentsKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/** Cache the fresh detail + invalidate EVERY balance read after a write.
 * `root()` (not `all(scopeKey)`) on purpose: a balance moves money the other
 * selections' landing cards and by-type pills show too, so every scope's
 * reads go (see query-keys.ts).
 *
 * Installments go too. They live under their own domain key, so no prefix of
 * the balance keys reaches them — yet `total_installments`, `installment_amount`
 * and `target_balance` are exactly what the edit dialog writes, and the schedule
 * is derived from them. Without this the panel in the same modal keeps showing
 * the old rows (and `staleTime` is 60s with no refetch on focus, so it does not
 * quietly heal). */
const useApplyBalanceWrite = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return (updated: BalanceRead) => {
    queryClient.setQueryData(apDriverBalancesKeys.detail(scopeKey, updated.uuid), updated);
    void queryClient.invalidateQueries({ queryKey: apDriverBalancesKeys.root() });
    void queryClient.invalidateQueries({ queryKey: apInstallmentsKeys.root() });
  };
};

export const useCreateDriverBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  return useMutation({
    mutationFn: (data: BalanceCreate) => apDriverBalancesApi.create(data),
    onSuccess: apply,
  });
};

export const useUpdateDriverBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  return useMutation({
    mutationFn: ({ balanceUuid, data }: { balanceUuid: string; data: BalanceUpdate }) =>
      apDriverBalancesApi.patch(balanceUuid, data),
    onSuccess: apply,
  });
};

export const useCloseDriverBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  return useMutation({
    mutationFn: ({ balanceUuid, notes }: { balanceUuid: string; notes?: string | null }) =>
      apDriverBalancesApi.close(balanceUuid, { notes: notes || null }),
    onSuccess: apply,
  });
};

export const useReopenDriverBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  return useMutation({
    mutationFn: (balanceUuid: string) => apDriverBalancesApi.reopen(balanceUuid),
    onSuccess: apply,
  });
};

/**
 * Hand back what the company holds — an escrow at termination, or a loan paid
 * past zero. The schedule flips direction, so the installments panel refreshes
 * with it (both caches go through `apply`).
 */
export const useReturnDriverBalanceMutation = () => {
  const apply = useApplyBalanceWrite();
  return useMutation({
    mutationFn: ({ balanceUuid, data }: { balanceUuid: string; data: BalanceReturn }) =>
      apDriverBalancesApi.returnMoney(balanceUuid, data),
    onSuccess: apply,
  });
};

export const useDeleteDriverBalanceMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (balanceUuid: string) => apDriverBalancesApi.remove(balanceUuid),
    onSuccess: (_void, balanceUuid) => {
      queryClient.removeQueries({ queryKey: apDriverBalancesKeys.detail(scopeKey, balanceUuid) });
      void queryClient.invalidateQueries({ queryKey: apDriverBalancesKeys.root() });
      // The deleted balance took its schedule with it.
      void queryClient.invalidateQueries({ queryKey: apInstallmentsKeys.root() });
    },
  });
};
