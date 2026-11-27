"use client";

import { useQuery } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { companyConfigurationsRoutingGetRoutingConfig } from "@/shared/api/generated/company-configurations-routing/company-configurations-routing";
import { httpStatusOf } from "@/shared/lib";
import { companyRoutingConfigKeys } from "../api/query-keys";

/**
 * The company's single routing-configuration record. Resolves to `null` when
 * the company has never saved one (404) — the form then shows the backend
 * defaults and the first PUT creates the record. Always names the company
 * (`useSingleCompanyId()` under the section's `RequireSingleCompany`).
 */
export const useRoutingConfigQuery = () => {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useQuery({
    queryKey: companyRoutingConfigKeys.all(scopeKey),
    queryFn: async () => {
      try {
        return await companyConfigurationsRoutingGetRoutingConfig({ company_uuid: companyUuid });
      } catch (error: unknown) {
        if (httpStatusOf(error) === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(scopeKey && companyUuid),
  });
};
