"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { employeePayKeys } from "@/entities/employee";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { accountingPayrollSettingsSaveSettings } from "@/shared/api/generated/accounting-payroll-settings/accounting-payroll-settings";
import type { PayrollSettingsUpdate } from "@/shared/api/generated/models";

import { payrollSettingsKeys } from "../api/query-keys";

/**
 * Save the company's payroll settings (`PUT`). The backend made this a true
 * per-company singleton, so the old create/patch/delete trio is gone: one
 * upsert covers both the first save and every edit after it, and the response
 * is the full row we seed the cache with. The body always names the company
 * (`useSingleCompanyId()` under `RequireSingleCompany`).
 */
export const useSavePayrollSettingsMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useMutation({
    mutationFn: (data: Omit<PayrollSettingsUpdate, "company_uuid">) =>
      accountingPayrollSettingsSaveSettings({ ...data, company_uuid: companyUuid }),
    onSuccess: (saved) => {
      queryClient.setQueryData(payrollSettingsKeys.detail(scopeKey, companyUuid), saved);
      void queryClient.invalidateQueries({ queryKey: payrollSettingsKeys.all(scopeKey) });
      // The employees' pay day dates every line of the pay sheet (due date, overdue).
      void queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) });
    },
  });
};
