"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { organizationApi } from "../api/organization-api";
import { organizationKeys } from "../api/query-keys";

/** Org summary: identity + contact info + every company in the org. */
export const useOrganizationQuery = () => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: organizationKeys.summary(scopeKey),
    queryFn: () => organizationApi.getOrganization(),
    enabled: Boolean(scopeKey),
  });
};

/** One company's full record (detail page). */
export const useOrganizationCompanyQuery = (companyUuid: string | undefined) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: organizationKeys.company(scopeKey, companyUuid ?? "none"),
    queryFn: () => organizationApi.getCompany(companyUuid as string),
    enabled: Boolean(scopeKey && companyUuid),
  });
};
