"use client";

import { useQuery } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { accountingPayrollSettingsGetSettings } from "@/shared/api/generated/accounting-payroll-settings/accounting-payroll-settings";
import type { PayrollSettingsRead } from "@/shared/api/generated/models";
import { ApiError, normalizeError } from "@/shared/lib/errors";

import { payrollSettingsKeys } from "../api/query-keys";

/**
 * Reads the company's payroll settings. The endpoint is a per-company singleton;
 * when no settings exist yet it 404s — we map that to `null` so the form treats
 * it as "not created yet" (POST on save) rather than surfacing an error. Only a
 * 404: the "kept per company" 422 must surface, never read as "no settings".
 * `company_uuid` is always sent (the page sits under `RequireSingleCompany`).
 */
export const usePayrollSettingsQuery = () => {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useQuery<PayrollSettingsRead | null>({
    queryKey: payrollSettingsKeys.detail(scopeKey, companyUuid),
    queryFn: async () => {
      try {
        return await accountingPayrollSettingsGetSettings({ company_uuid: companyUuid });
      } catch (error) {
        const normalized = normalizeError(error);
        if (normalized instanceof ApiError && normalized.statusCode === 404) {
          return null;
        }
        throw error;
      }
    },
    enabled: Boolean(scopeKey && companyUuid),
  });
};
