"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { accountingInvoiceSettingsSaveSettings } from "@/shared/api/generated/accounting-invoice-settings/accounting-invoice-settings";
import { invoiceSettingsKeys } from "../api/query-keys";
import type { InvoiceSettingsUpdate } from "@/shared/api/generated/models";

/**
 * `PUT` the company's invoice settings — a partial upsert: only the keys in the
 * body are written, so a single toggle can be sent on its own without blanking
 * out `terms` / `payment_type`. Returns the full updated record. The body
 * always names the company (`useSingleCompanyId()` under `RequireSingleCompany`).
 */
export const useSaveInvoiceSettingsMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useMutation({
    mutationFn: (data: Omit<InvoiceSettingsUpdate, "company_uuid">) =>
      accountingInvoiceSettingsSaveSettings({ ...data, company_uuid: companyUuid }),
    onSuccess: (updated) => {
      queryClient.setQueryData(invoiceSettingsKeys.settings(scopeKey, companyUuid), updated);
    },
  });
};
