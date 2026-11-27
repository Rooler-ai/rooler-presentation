"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useCanReadCoverages } from "@/entities/insurance-coverage";
import {
  claimsConfirmInsurancePolicy,
  claimsListInsurancePolicies,
} from "@/shared/api/generated/claims/claims";
import { hrHiringInsuranceListInsuranceContacts } from "@/shared/api/generated/hr-hiring-insurance/hr-hiring-insurance";
import type { InsurancePolicyConfirm } from "@/shared/api/generated/models";

import { fleetInsuranceKeys } from "../api/query-keys";
import { useRefreshOutsideInsurance } from "./use-refresh-outside";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

/**
 * Whether this member may read the coverages (`claim:read` OR
 * `fleet_insurance:read`) — the pickers' hint reads it.
 */
export { useCanReadCoverages };

/**
 * The company's coverages — `GET /safety/claims/insurance-policies`
 * (`claim:read` or `fleet_insurance:read`). The one query behind the Coverages
 * tab and every coverage picker (documents, liability, reports), so one fetch
 * serves them all. With neither it stays off (`isPending` with no fetch) — callers
 * check `useCanReadCoverages()` to show a hint instead of a loader.
 */
export function useCoveragesQuery({ enabled = true }: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadCoverages();
  return useQuery({
    queryKey: fleetInsuranceKeys.coverages(scopeKey),
    queryFn: () => claimsListInsurancePolicies(),
    enabled: enabled && Boolean(scopeKey) && canRead,
    staleTime: 60_000,
  });
}

/**
 * Who can receive unit notices: the insurance contacts kept in HR › Hiring
 * settings (`notice_contact_uuid` points at one). Read while the form is open;
 * without `insurance_contact:read` it answers 403 and the picker offers only
 * "the claims email".
 */
export function useNoticeContactsQuery(companyUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetInsuranceKeys.sub(scopeKey, "notice-contacts", companyUuid),
    // Contacts belong to one company and a policy only accepts its own company's.
    queryFn: () =>
      hrHiringInsuranceListInsuranceContacts({ limit: 100 }, companyRequestOptions(companyUuid)),
    select: (page) => [...(page.items ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    enabled: Boolean(scopeKey && companyUuid),
    retry: false,
    staleTime: 60_000,
  });
}

/**
 * Confirm a coverage filled in from FMCSA. Refreshes the whole fleet insurance
 * slice: notices, reports, the schedule check and the liability panel read it.
 */
export function useCoverageMutations() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refreshOutside = useRefreshOutsideInsurance();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.all(scopeKey) }),
      refreshOutside(),
    ]);

  const confirm = useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: InsurancePolicyConfirm }) =>
      claimsConfirmInsurancePolicy(uuid, body),
    onSuccess: refresh,
  });

  return { confirm };
}
