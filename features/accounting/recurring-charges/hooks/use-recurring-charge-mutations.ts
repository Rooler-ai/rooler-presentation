"use client";

import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { RecurringChargeCreate, RecurringChargeUpdate } from "@/shared/api/generated/models";

import {
  apChargeLinesKeys,
  apDriverPayrollLinesKeys,
  apPayrollRunsKeys,
} from "../../ap/api/query-keys";
import { recurringChargesApi } from "../api/recurring-charges";
import { recurringChargesKeys } from "../api/query-keys";

/**
 * Write path for recurring deductions. Each mutation invalidates the feature's
 * own caches (`recurringChargesKeys.all(scopeKey)`: the lists, and who is
 * enrolled on a type) so the table refreshes without a manual reload; update
 * and activate/deactivate also drop the affected detail entry. Mirrors
 * `features/accounting/ap/hooks/use-payroll-run-mutations.ts`.
 *
 * A recurring charge also reshapes statements: the backend puts a new charge
 * on every open statement of its drivers at once, and recalculates their lines
 * when a rate, the dates or the active flag change. So every write also
 * invalidates the statements' deduction lines, the statements and the runs
 * (their totals) — a statement open in this session would otherwise keep the
 * old line for a minute.
 */
const useInvalidateAfterRecurringChargeWrite = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: recurringChargesKeys.all(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: apChargeLinesKeys.root() });
    void queryClient.invalidateQueries({ queryKey: apDriverPayrollLinesKeys.all(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: apPayrollRunsKeys.all(scopeKey) });
  }, [queryClient, scopeKey]);
};

export const useCreateRecurringChargeMutation = () => {
  const invalidate = useInvalidateAfterRecurringChargeWrite();

  return useMutation({
    mutationFn: (data: RecurringChargeCreate) => recurringChargesApi.create(data),
    onSuccess: () => invalidate(),
  });
};

export const useUpdateRecurringChargeMutation = () => {
  const invalidate = useInvalidateAfterRecurringChargeWrite();

  return useMutation({
    mutationFn: ({ recUuid, data }: { recUuid: string; data: RecurringChargeUpdate }) =>
      recurringChargesApi.patch(recUuid, data),
    // The detail entry sits under `recurringChargesKeys.all`, so it is re-read too.
    onSuccess: () => invalidate(),
  });
};

export const useDeleteRecurringChargeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateAfterRecurringChargeWrite();

  return useMutation({
    mutationFn: (recUuid: string) => recurringChargesApi.remove(recUuid),
    onSuccess: (_void, recUuid) => {
      queryClient.removeQueries({ queryKey: recurringChargesKeys.detail(scopeKey, recUuid) });
      invalidate();
    },
  });
};

/**
 * Activate / deactivate. The status transition endpoint is gone — the lifecycle
 * is now the `is_active` boolean, so this is an ordinary PATCH.
 */
export const useSetRecurringChargeActiveMutation = () => {
  const invalidate = useInvalidateAfterRecurringChargeWrite();

  return useMutation({
    mutationFn: ({ recUuid, isActive }: { recUuid: string; isActive: boolean }) =>
      recurringChargesApi.patch(recUuid, { is_active: isActive }),
    onSuccess: () => invalidate(),
  });
};
