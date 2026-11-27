"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

import { ediAccountApi } from "../api/account";
import { ediAccountKeys } from "../api/query-keys";

/**
 * Our EDI identity (ISA IDs, SCAC, webhook token). 404s when no account
 * exists — gate rendering on `useEdiStatusQuery().data?.has_account` instead
 * of branching on the error here.
 */
export function useEdiAccountQuery(enabled = true) {
  const scopeKey = useScopeKey();
  // One account per company — the one company `RequireSingleCompany` resolved
  // (`AccountPage`); disabled, never sent without it, under several.
  const companyUuid = useSingleCompanyId();

  return useQuery({
    queryKey: ediAccountKeys.all(scopeKey),
    queryFn: () => ediAccountApi.getEdiAccount(companyUuid!),
    enabled: Boolean(scopeKey) && Boolean(companyUuid) && enabled,
    retry: false,
  });
}
