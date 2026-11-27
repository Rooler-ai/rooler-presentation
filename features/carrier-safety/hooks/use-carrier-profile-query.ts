import { useQuery } from "@tanstack/react-query";

import { companyUuidParams, useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

import { carrierSafetyApi } from "../api/carriers";
import { carrierSafetyKeys } from "../api/query-keys";
import { carrierQueryGate, FMCSA_QUERY_DEFAULTS, type CarrierQueryOptions } from "./query-defaults";

/**
 * §2 `GET /carriers/mine` — one of our own companies, by the USDOT number on
 * its profile. The record is per company: under one selected company the
 * backend takes that one, under several it needs `company_uuid` (else 422), so
 * `companyUuid` names it (`resolveMineCompany`) and the query waits while none
 * is known. A `404` ("This company has no USDOT number on its profile.") is an
 * expected answer, not a failure: the tab falls back to the search prompt.
 */
export function useMyCarrierProfileQuery(
  companyUuid: string | null,
  { enabled = true }: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const singleCompanyId = useSingleCompanyId();
  const params = companyUuidParams(companyUuid, singleCompanyId);
  return useQuery({
    queryKey: carrierSafetyKeys.mine(scopeKey, params.company_uuid ?? null),
    queryFn: () => carrierSafetyApi.getMine(params),
    enabled:
      enabled && Boolean(scopeKey) && (singleCompanyId !== null || Boolean(params.company_uuid)),
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §2 `GET /carriers/{dot}` — census profile plus `live` (use `live.allowed_to_operate` as the badge). */
export function useCarrierProfileQuery(
  dotNumber: string | null,
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.profile(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getProfile(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}
