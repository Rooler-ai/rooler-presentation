"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { driverSalaryKeys } from "@/entities/driver-salary";
import { useScopeKey } from "@/shared/tenancy";
import type {
  DriverPayrollLineLockRequest,
  DriverPayrollLineRead,
  DriverPayrollLineStatusChange,
} from "@/shared/api/generated/models";

import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";
import {
  apChargeLinesKeys,
  apDriverBalancesKeys,
  apDriverPayrollLinesKeys,
  apInstallmentsKeys,
  apPayrollRunsKeys,
} from "../api/query-keys";

/**
 * Refresh the line itself, the run's settlement list, the run totals/header, and
 * — because settling / recalling a settlement is when balance-linked lines move
 * the driver's `DriverBalance` server-side — every driver-balance widget, the
 * settlement's own charge lines and the installment schedules. The Balances tab
 * of the settlement prints each installment's "Remaining" and "Paid" from its
 * charge line; without refetching those it kept "$2,500.00 · Not yet" after a
 * Settle (and the paid date after a Recall) until the page was reloaded.
 */
const useApplyLineRead = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return (updated: DriverPayrollLineRead) => {
    queryClient.setQueryData(apDriverPayrollLinesKeys.detail(scopeKey, updated.uuid), updated);
    void queryClient.invalidateQueries({
      queryKey: apDriverPayrollLinesKeys.lists(scopeKey),
    });
    void queryClient.invalidateQueries({
      queryKey: apDriverPayrollLinesKeys.totals(scopeKey, updated.uuid),
    });
    const runUuid = updated.payroll_run.uuid;
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.totals(scopeKey, runUuid),
    });
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.detail(scopeKey, runUuid),
    });
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.lists(scopeKey),
    });
    void queryClient.invalidateQueries({
      queryKey: apDriverBalancesKeys.root(),
    });
    void queryClient.invalidateQueries({
      queryKey: apChargeLinesKeys.all(scopeKey, updated.uuid),
    });
    void queryClient.invalidateQueries({
      queryKey: apInstallmentsKeys.root(),
    });
    // Settling and recalling change what Salary report and Salary payout show.
    void queryClient.invalidateQueries({ queryKey: driverSalaryKeys.all(scopeKey) });
  };
};

/** unsettled → settled. */
export const useTransitionDriverPayrollLineMutation = () => {
  const applyLineRead = useApplyLineRead();

  return useMutation({
    mutationFn: ({ dplUuid, data }: { dplUuid: string; data: DriverPayrollLineStatusChange }) =>
      apDriverPayrollLinesApi.transition(dplUuid, data),
    onSuccess: applyLineRead,
  });
};

/** settled → unsettled (dedicated endpoint). */
export const useRecallDriverPayrollLineMutation = () => {
  const applyLineRead = useApplyLineRead();

  return useMutation({
    mutationFn: (dplUuid: string) => apDriverPayrollLinesApi.recall(dplUuid),
    onSuccess: applyLineRead,
  });
};

/**
 * Freeze the settlement by hand (no status change) — holds the figures still
 * while they are checked. Needs `ap_payroll:update`. Returns the full line.
 */
export const useLockDriverPayrollLineMutation = () => {
  const applyLineRead = useApplyLineRead();

  return useMutation({
    mutationFn: ({ dplUuid, data }: { dplUuid: string; data?: DriverPayrollLineLockRequest }) =>
      apDriverPayrollLinesApi.lock(dplUuid, data),
    onSuccess: applyLineRead,
  });
};

/**
 * Release the record lock, leaving the settlement settled and its realized
 * balances alone. Needs `ap_payroll:update`. Returns the full line, so the same
 * cache fan-out as a transition applies.
 */
export const useUnlockDriverPayrollLineMutation = () => {
  const applyLineRead = useApplyLineRead();

  return useMutation({
    mutationFn: (dplUuid: string) => apDriverPayrollLinesApi.unlock(dplUuid),
    onSuccess: applyLineRead,
  });
};

/** Soft-delete a settlement (and its child rows). */
export const useDeleteDriverPayrollLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ dplUuid }: { dplUuid: string; runUuid?: string }) =>
      apDriverPayrollLinesApi.remove(dplUuid),
    onSuccess: (_void, { dplUuid, runUuid }) => {
      queryClient.removeQueries({
        queryKey: apDriverPayrollLinesKeys.detail(scopeKey, dplUuid),
      });
      void queryClient.invalidateQueries({
        queryKey: apDriverPayrollLinesKeys.lists(scopeKey),
      });
      if (runUuid) {
        void queryClient.invalidateQueries({
          queryKey: apPayrollRunsKeys.totals(scopeKey, runUuid),
        });
        void queryClient.invalidateQueries({
          queryKey: apPayrollRunsKeys.detail(scopeKey, runUuid),
        });
      }
      void queryClient.invalidateQueries({
        queryKey: apPayrollRunsKeys.lists(scopeKey),
      });
      void queryClient.invalidateQueries({ queryKey: driverSalaryKeys.all(scopeKey) });
    },
  });
};
