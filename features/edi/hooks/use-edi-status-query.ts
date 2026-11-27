"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

import { ediStatusApi } from "../api/status";
import { ediStatusKeys } from "../api/query-keys";

/**
 * Which EDI screen to render. No permission required on the backend. Per
 * company: mounted only where one company is resolved (`EdiLanding` under
 * `RequireSingleCompany`, `EdiWorkspaceGate`'s one-company branch), so the
 * scope key (`<org>|<uuid>`) is per company too. Disabled — never sent
 * without `company_uuid` — while `useSingleCompanyId()` is null.
 */
export function useEdiStatusQuery() {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();

  return useQuery({
    queryKey: ediStatusKeys.all(scopeKey),
    queryFn: () => ediStatusApi.getEdiStatus(companyUuid!),
    enabled: Boolean(scopeKey) && Boolean(companyUuid),
  });
}
