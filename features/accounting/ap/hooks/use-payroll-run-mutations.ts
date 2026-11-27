"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { driverSalaryKeys } from "@/entities/driver-salary";
import { useScopeKey } from "@/shared/tenancy";
import type {
  PagePayrollRunListItem,
  PayrollRunGenerateRequest,
  PayrollRunListItem,
  PayrollRunRead,
  PayrollRunStatusChange,
  PayrollRunUpdate,
} from "@/shared/api/generated/models";

import { apPayrollRunsApi } from "../api/ap-payroll-runs";
import {
  apDriverBalancesKeys,
  apDriverPayrollLinesKeys,
  apPayrollRunsKeys,
} from "../api/query-keys";
import { payrollRunReadToListItem } from "../model/payroll-run";

const patchRunItemInList = (
  response: PagePayrollRunListItem,
  item: PayrollRunListItem,
): PagePayrollRunListItem => ({
  ...response,
  items: (response.items ?? []).map((row) => (row.uuid === item.uuid ? { ...row, ...item } : row)),
});

/** Shared cache write for endpoints that return a full `PayrollRunRead`. */
const useApplyRunRead = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return (updated: PayrollRunRead) => {
    queryClient.setQueryData(apPayrollRunsKeys.detail(scopeKey, updated.uuid), updated);
    const item = payrollRunReadToListItem(updated);
    queryClient.setQueriesData(
      { queryKey: apPayrollRunsKeys.lists(scopeKey) },
      (old: PagePayrollRunListItem | undefined) => (old ? patchRunItemInList(old, item) : old),
    );
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.all(scopeKey),
    });
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.totals(scopeKey, updated.uuid),
    });
    // A run marked paid (or back) moves its pay day in Salary payout and what
    // the salary report counts as owed.
    void queryClient.invalidateQueries({ queryKey: driverSalaryKeys.all(scopeKey) });
  };
};

/**
 * Generate a new run synchronously from a period (+ optional drivers/trips).
 * `scopeCompanyUuid` (a company uuid, never the scope key) pins the call's
 * selection header to the run's company — needed for `select_all` when the
 * page is not scoped to exactly that company.
 */
export const useCreatePayrollRunMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      data,
      scopeCompanyUuid,
    }: {
      data: PayrollRunGenerateRequest;
      scopeCompanyUuid?: string;
    }) => apPayrollRunsApi.create(data, scopeCompanyUuid),
    onSuccess: (created) => {
      queryClient.setQueryData(apPayrollRunsKeys.detail(scopeKey, created.uuid), created);
      void queryClient.invalidateQueries({
        queryKey: apPayrollRunsKeys.all(scopeKey),
      });
    },
  });
};

/** Edit the run header (notes). */
export const useUpdatePayrollRunMutation = () => {
  const applyRunRead = useApplyRunRead();

  return useMutation({
    mutationFn: ({ runUuid, data }: { runUuid: string; data: PayrollRunUpdate }) =>
      apPayrollRunsApi.patch(runUuid, data),
    onSuccess: applyRunRead,
  });
};

/** Move a run along its lifecycle (pending / reviewed / paid). */
export const useTransitionPayrollRunMutation = () => {
  const applyRunRead = useApplyRunRead();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ runUuid, data }: { runUuid: string; data: PayrollRunStatusChange }) =>
      apPayrollRunsApi.transition(runUuid, data),
    onSuccess: (updated) => {
      applyRunRead(updated);
      // Un-reviewing / voiding a run reverses the realized balance paydowns of
      // its settled settlements, so every driver-balance widget can be stale.
      void queryClient.invalidateQueries({
        queryKey: apDriverBalancesKeys.root(),
      });
    },
  });
};

/** Add one or more drivers to an existing draft run. */
export const useAddDriversToPayrollRunMutation = () => {
  const applyRunRead = useApplyRunRead();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    // Exactly one of the two, mirroring POST /payroll-runs: picked drivers get a
    // settlement each; picked trips get their drivers' settlements (raised if
    // missing) with those trips on them.
    mutationFn: ({
      runUuid,
      driverUuids,
      tripUuids,
    }: {
      runUuid: string;
      driverUuids?: string[];
      tripUuids?: string[];
    }) =>
      apPayrollRunsApi.addDrivers(
        runUuid,
        tripUuids ? { trip_uuids: tripUuids } : { driver_uuids: driverUuids ?? [] },
      ),
    onSuccess: (updated) => {
      applyRunRead(updated);
      // New settlement children appear — drop their cached lists and details.
      void queryClient.invalidateQueries({
        queryKey: apDriverPayrollLinesKeys.all(scopeKey),
      });
    },
  });
};

/** Soft-delete a run and every settlement child attached to it. */
export const useDeletePayrollRunMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (runUuid: string) => apPayrollRunsApi.remove(runUuid),
    onSuccess: (_void, runUuid) => {
      queryClient.removeQueries({ queryKey: apPayrollRunsKeys.detail(scopeKey, runUuid) });
      queryClient.removeQueries({ queryKey: apPayrollRunsKeys.totals(scopeKey, runUuid) });
      void queryClient.invalidateQueries({
        queryKey: apPayrollRunsKeys.all(scopeKey),
      });
      // Its settlements leave the salary report with it.
      void queryClient.invalidateQueries({ queryKey: driverSalaryKeys.all(scopeKey) });
    },
  });
};
