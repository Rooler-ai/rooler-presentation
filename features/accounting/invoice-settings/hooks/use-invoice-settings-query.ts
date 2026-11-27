"use client";

import { useQuery } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { accountingInvoiceSettingsGetSettings } from "@/shared/api/generated/accounting-invoice-settings/accounting-invoice-settings";
import { invoiceSettingsKeys } from "../api/query-keys";

/**
 * The company's single invoice-settings record.
 *
 * Never 404s: if the company has never configured settings, the backend creates
 * an all-defaults row and returns it — so there is no "does it exist yet?" branch.
 * Per company: the page sits under `RequireSingleCompany`, and `company_uuid`
 * is always sent so the "kept per company" 422 cannot fire whatever the header.
 */
export const useInvoiceSettingsQuery = () => {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useQuery({
    queryKey: invoiceSettingsKeys.settings(scopeKey, companyUuid),
    queryFn: () => accountingInvoiceSettingsGetSettings({ company_uuid: companyUuid }),
    enabled: Boolean(scopeKey && companyUuid),
  });
};
