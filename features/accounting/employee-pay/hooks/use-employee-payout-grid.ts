"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { employeePayKeys } from "@/entities/employee";
import {
  accountingEmployeePayEmployeeSalaryPayoutGrid,
  accountingEmployeePaySaveEmployeePayNote,
} from "@/shared/api/generated/accounting-employee-pay/accounting-employee-pay";
import type {
  AccountingEmployeePayEmployeeSalaryPayoutGridParams,
  EmployeeSalaryPayoutGrid,
} from "@/shared/api/generated/models";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";
import { applyPayoutNote } from "@/shared/ui/payout-grid";

/**
 * The employees' payout grid (BAC-544) — a row per person per company, a
 * column per pay date (an advance's or a settled statement's `paid_on`), then
 * what is still owed. Not paged; the range is at most 366 days, refused before
 * the request (`enabled`).
 */
export const useEmployeeSalaryPayoutGridQuery = (
  params: AccountingEmployeePayEmployeeSalaryPayoutGridParams,
  options: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.payoutGrid(scopeKey, params),
    queryFn: () => accountingEmployeePayEmployeeSalaryPayoutGrid(params),
    enabled: Boolean(scopeKey) && (options.enabled ?? true),
  });
};

export interface SaveEmployeePayNoteVariables {
  userUuid: string;
  /** The row's company — a person has one note per company. */
  companyUuid: string;
  /** `null` clears the note. */
  note: string | null;
}

/**
 * Saves (or clears) the accounting note of a grid row (`employee_pay:update`).
 * The request is pinned to the row's company and the answer is written onto
 * that row in every loaded grid of the scope — the cell is the confirmation,
 * so success shows no toast.
 */
export const useSaveEmployeePayNoteMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ userUuid, companyUuid, note }: SaveEmployeePayNoteVariables) =>
      accountingEmployeePaySaveEmployeePayNote(
        userUuid,
        { note },
        { company_uuid: companyUuid },
        companyRequestOptions(companyUuid),
      ),
    onSuccess: (saved) => {
      queryClient.setQueriesData<EmployeeSalaryPayoutGrid>(
        { queryKey: employeePayKeys.payoutGrids(scopeKey) },
        (grid) =>
          grid
            ? applyPayoutNote(
                grid,
                (row) =>
                  row.employee.uuid === saved.employee.uuid &&
                  row.company.uuid === saved.company.uuid,
                saved.note,
              )
            : grid,
      );
    },
    onError: (error) => showApiErrorToast(error, "Could not save the note"),
  });
};
