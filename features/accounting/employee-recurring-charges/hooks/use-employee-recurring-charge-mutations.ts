"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { isRefusedWriteError } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";
import type {
  EmployeeRecurringChargeCreate,
  EmployeeRecurringChargeUpdate,
} from "@/shared/api/generated/models";

import { employeeRecurringChargesApi } from "../api/employee-recurring-charges";
import { employeeRecurringChargesKeys } from "../api/query-keys";

/**
 * Write path for employee recurring charges. Each mutation invalidates the
 * feature's keys (`employeeRecurringChargesKeys.all(scopeKey)`) so the table
 * refreshes without a manual reload. Mirrors the driver slice's
 * `use-recurring-charge-mutations.ts`.
 */

export const useCreateEmployeeRecurringChargeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: EmployeeRecurringChargeCreate) => employeeRecurringChargesApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
    // Refused (403 / 404 / 409 — stopped by someone else, the viewer's own):
    // the row on screen is older than the server's, so the list is read again.
    onError: (error) => {
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
  });
};

export const useUpdateEmployeeRecurringChargeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      chargeUuid,
      data,
    }: {
      chargeUuid: string;
      data: EmployeeRecurringChargeUpdate;
    }) => employeeRecurringChargesApi.patch(chargeUuid, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
    // Refused (403 / 404 / 409 — stopped by someone else, the viewer's own):
    // the row on screen is older than the server's, so the list is read again.
    onError: (error) => {
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
  });
};

export const useDeleteEmployeeRecurringChargeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (chargeUuid: string) => employeeRecurringChargesApi.remove(chargeUuid),
    onSuccess: (_void, chargeUuid) => {
      queryClient.removeQueries({
        queryKey: employeeRecurringChargesKeys.detail(scopeKey, chargeUuid),
      });
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
    // Refused (403 / 404 / 409 — stopped by someone else, the viewer's own):
    // the row on screen is older than the server's, so the list is read again.
    onError: (error) => {
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
  });
};

/** Pause / resume — an ordinary PATCH of `is_active`; a paused charge skips the next statements. */
export const useSetEmployeeRecurringChargeActiveMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ chargeUuid, isActive }: { chargeUuid: string; isActive: boolean }) =>
      employeeRecurringChargesApi.patch(chargeUuid, { is_active: isActive }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
    // Refused (403 / 404 / 409 — stopped by someone else, the viewer's own):
    // the row on screen is older than the server's, so the list is read again.
    onError: (error) => {
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeeRecurringChargesKeys.all(scopeKey) });
    },
  });
};
