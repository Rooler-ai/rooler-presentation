"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

import { factoringSettingsApi } from "../api/factoring-settings";
import { factoringCompanyFactorsKeys } from "../api/query-keys";

/**
 * One company's default factor — what its AR batches bill through when they
 * name none. `companyUuid` defaults to the page's one selected company (the
 * factoring settings page sits under `RequireSingleCompany`); a caller working
 * under several companies (the AR batch create) passes its target company.
 * The request always names the company, so the "kept per company" 422 cannot
 * fire whatever the header.
 */
export const useFactoringSettingsQuery = (companyUuid?: string | null) => {
  const scopeKey = useScopeKey();
  const singleCompanyId = useSingleCompanyId();
  const target = companyUuid === undefined ? singleCompanyId : companyUuid;

  return useQuery({
    queryKey: factoringCompanyFactorsKeys.settings(scopeKey, target),
    queryFn: () => factoringSettingsApi.getFactoringSettings(target!),
    enabled: Boolean(scopeKey && target),
  });
};
