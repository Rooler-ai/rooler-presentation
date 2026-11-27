"use client";

import { useQuery } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { companyPrefixesApi } from "../api/company-prefixes";
import { companyPrefixesKeys } from "../api/query-keys";

/** The one company's prefixes — waits for `useSingleCompanyId()` (the section's guard sets it). */
export const useCompanyPrefixesQuery = () => {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useQuery({
    queryKey: companyPrefixesKeys.all(scopeKey),
    queryFn: () => companyPrefixesApi.getCompanyPrefixes(companyUuid!),
    enabled: Boolean(scopeKey && companyUuid),
  });
};
