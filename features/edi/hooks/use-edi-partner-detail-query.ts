"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediPartnersApi } from "../api/partners";
import { ediPartnersKeys } from "../api/query-keys";

/** Partner plus its per-document readiness — the admin readiness table. */
export function useEdiPartnerDetailQuery(partnerUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ediPartnersKeys.detail(scopeKey, partnerUuid ?? ""),
    queryFn: () => ediPartnersApi.getEdiPartner(partnerUuid as string),
    enabled: Boolean(scopeKey && partnerUuid),
  });
}

/** Just the readiness rows, for a UI that renders them separately from the detail. */
export function useEdiPartnerCapabilitiesQuery(partnerUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ediPartnersKeys.sub(scopeKey, "capabilities", partnerUuid ?? ""),
    queryFn: () => ediPartnersApi.getEdiPartnerCapabilities(partnerUuid as string),
    enabled: Boolean(scopeKey && partnerUuid),
  });
}
