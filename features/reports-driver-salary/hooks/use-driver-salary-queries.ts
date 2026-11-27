"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { driverSalaryKeys } from "@/entities/driver-salary";
import {
  reportsGetSalaryPayoutEndpoint,
  reportsGetSalaryPayoutGridEndpoint,
  reportsGetSalaryReportEndpoint,
  reportsSaveDriverPayNoteEndpoint,
} from "@/shared/api/generated/reports/reports";
import type { SalaryPayoutGrid } from "@/shared/api/generated/models";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";

import { applyPayNote } from "../lib/payout-grid";
import type { SalaryRangeParams } from "../lib/salary-params";

/** Salary report — one row per driver per company, by pay period. Not paged. */
export function useSalaryReportQuery(params: SalaryRangeParams, { enabled = true } = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: driverSalaryKeys.list(scopeKey, params),
    queryFn: () => reportsGetSalaryReportEndpoint(params),
    enabled: Boolean(scopeKey) && enabled,
  });
}

/** Salary payout grid — one column per pay date. Not paged; the range is at most 366 days. */
export function useSalaryPayoutGridQuery(params: SalaryRangeParams, { enabled = true } = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: driverSalaryKeys.grid(scopeKey, params),
    queryFn: () => reportsGetSalaryPayoutGridEndpoint(params),
    enabled: Boolean(scopeKey) && enabled,
  });
}

/** One driver's statements for the range; held off until a driver is picked. */
export function useSalaryPayoutQuery(driverUuid: string | null, params: SalaryRangeParams) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: driverSalaryKeys.payout(scopeKey, { driver_uuid: driverUuid, ...params }),
    queryFn: () => reportsGetSalaryPayoutEndpoint({ driver_uuid: driverUuid ?? "", ...params }),
    enabled: Boolean(scopeKey) && Boolean(driverUuid),
    // A 404 is the answer (not in the selected companies), not a blip to retry.
    retry: false,
  });
}

export interface SavePayNoteVariables {
  driverUuid: string;
  /** The row's company — a driver has one note per company. */
  companyUuid: string;
  /** `null` clears the note. */
  note: string | null;
}

/**
 * Saves (or clears) the accounting note of a grid row. The request is pinned to
 * the row's company, and the answer is written onto that row in every loaded
 * grid of the scope — the note cell is the confirmation, so success shows no
 * toast.
 */
export function useSavePayNoteMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ driverUuid, companyUuid, note }: SavePayNoteVariables) =>
      reportsSaveDriverPayNoteEndpoint(driverUuid, { note }, companyRequestOptions(companyUuid)),
    onSuccess: (saved) => {
      queryClient.setQueriesData<SalaryPayoutGrid>(
        { queryKey: driverSalaryKeys.grids(scopeKey) },
        (grid) => (grid ? applyPayNote(grid, saved) : grid),
      );
    },
    onError: (error) => showApiErrorToast(error, "Could not save the note"),
  });
}
