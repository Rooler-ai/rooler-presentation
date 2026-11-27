"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { PayrollLoadLineUpdate } from "@/shared/api/generated/models";

import { apLoadLinesApi } from "../api/ap-load-lines";
import {
  apChargeLinesKeys,
  apDriverPayrollLinesKeys,
  apLoadLinesKeys,
  apPayrollRunsKeys,
} from "../api/query-keys";
import { mapLoadLineToRow, type LoadLineRow } from "../model/load-line";

/**
 * Load lines (trips) attached to a settlement. Read path is provided; the
 * section owner adds attach/detach mutations BELOW in this file.
 *
 * Pattern reference: `hooks/use-payroll-run-mutations.ts`.
 * Endpoints ready in `api/ap-load-lines.ts` (`attach`, `remove`).
 * After a mutation: invalidate `apLoadLinesKeys.all(scopeKey, dplUuid)`, the settlement's
 * deduction lines (`apChargeLinesKeys.all` — a per-mile one follows the trips) AND the parent
 * settlement totals (`apDriverPayrollLinesKeys.totals(scopeKey, dplUuid)`) + run totals.
 */
export interface LoadLinesQueryParams {
  /** Panel filters as the `filters` JSON envelope (see `rulesToFiltersParam`). */
  filters?: string;
  /** Server-side search over the endpoint's searchable fields (load number). */
  search?: string;
}

export const useLoadLinesQuery = (dplUuid: string, params: LoadLinesQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const filters = params.filters || undefined;
  const search = params.search || undefined;

  const query = useQuery({
    queryKey: apLoadLinesKeys.list(scopeKey, dplUuid, { filters, search }),
    queryFn: () =>
      apLoadLinesApi.list(dplUuid, {
        ...(filters ? { filters } : {}),
        ...(search ? { search } : {}),
      }),
    enabled: Boolean(scopeKey) && Boolean(dplUuid),
  });

  const rows: LoadLineRow[] = useMemo(
    () => (query.data?.items ?? []).map(mapLoadLineToRow),
    [query.data?.items],
  );

  return { ...query, rows, total: query.data?.meta.total ?? rows.length };
};

/**
 * Invalidate the load-line list + the settlement and run totals after a write —
 * and the settlement's deduction lines: a recurring deduction charged per mile
 * is worked out from the statement's own miles, so a trip attached, detached or
 * recalculated changes that line's amount (or raises the line on a statement
 * that had no miles). Without it the Recurring tab kept the old figure while the
 * header's Deductions already showed the new one.
 */
const useInvalidateAfterLoadLineWrite = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return (dplUuid: string, payrollRunUuid: string) => {
    void queryClient.invalidateQueries({ queryKey: apLoadLinesKeys.all(scopeKey, dplUuid) });
    void queryClient.invalidateQueries({ queryKey: apChargeLinesKeys.all(scopeKey, dplUuid) });
    void queryClient.invalidateQueries({
      queryKey: apDriverPayrollLinesKeys.totals(scopeKey, dplUuid),
    });
    void queryClient.invalidateQueries({
      queryKey: apDriverPayrollLinesKeys.detail(scopeKey, dplUuid),
    });
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.totals(scopeKey, payrollRunUuid),
    });
    // Attaching/detaching changes which trips are still available to attach.
    void queryClient.invalidateQueries({
      queryKey: apPayrollRunsKeys.eligibleTripsAll(scopeKey),
    });
  };
};

/** Attach a (missed/late) completed trip to this settlement. Pay is computed
 * server-side from the settlement's frozen contract snapshot. */
export const useAttachTripMutation = () => {
  const invalidate = useInvalidateAfterLoadLineWrite();

  return useMutation({
    mutationFn: ({
      dplUuid,
      tripUuid,
    }: {
      dplUuid: string;
      tripUuid: string;
      payrollRunUuid: string;
    }) => apLoadLinesApi.attach(dplUuid, { trip_uuid: tripUuid }),
    onSuccess: (_line, { dplUuid, payrollRunUuid }) => invalidate(dplUuid, payrollRunUuid),
  });
};

/** Detach a load line from a draft settlement. */
export const useDetachLoadLineMutation = () => {
  const invalidate = useInvalidateAfterLoadLineWrite();

  return useMutation({
    mutationFn: ({
      dplUuid,
      pllUuid,
    }: {
      dplUuid: string;
      pllUuid: string;
      payrollRunUuid: string;
    }) => apLoadLinesApi.remove(dplUuid, pllUuid),
    onSuccess: (_void, { dplUuid, payrollRunUuid }) => invalidate(dplUuid, payrollRunUuid),
  });
};

/**
 * Correct one load line's figures.
 *
 * Only what is sent is written, and nothing is recomputed server-side: the pay
 * is the money, the rate fields record how it was reached. Run totals do
 * recalculate, so the settlement and run totals are refreshed here.
 */
export const useCorrectLoadLineMutation = () => {
  const invalidate = useInvalidateAfterLoadLineWrite();

  return useMutation({
    mutationFn: ({
      dplUuid,
      pllUuid,
      data,
    }: {
      dplUuid: string;
      pllUuid: string;
      payrollRunUuid: string;
      data: PayrollLoadLineUpdate;
    }) => apLoadLinesApi.patch(dplUuid, pllUuid, data),
    onSuccess: (_result, { dplUuid, payrollRunUuid }) => invalidate(dplUuid, payrollRunUuid),
  });
};
