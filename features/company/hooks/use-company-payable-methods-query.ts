"use client";

import { useQuery } from "@tanstack/react-query";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { companyPayableMethodsApi } from "../api/company-payable-methods";
import { companyPayableMethodsKeys } from "../api/query-keys";
import type { PayableMethod } from "@/shared/api/generated/models";

export type UsePayableMethodQueryOptions = {
  enabled?: boolean;
};

/** The one company's payable methods — waits for `useSingleCompanyId()` (the section's guard). */
export const usePayableMethodsListQuery = () => {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useQuery({
    queryKey: companyPayableMethodsKeys.list(scopeKey),
    queryFn: () => companyPayableMethodsApi.listPayableMethods(),
    enabled: Boolean(scopeKey && companyUuid),
  });
};

export const usePayableMethodQuery = (
  method: PayableMethod | null,
  opts?: UsePayableMethodQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();
  const baseEnabled = Boolean(scopeKey && companyUuid && method);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: companyPayableMethodsKeys.detail(scopeKey, method as PayableMethod),
    queryFn: () => companyPayableMethodsApi.getPayableMethod(companyUuid!, method!),
    enabled,
  });
};
