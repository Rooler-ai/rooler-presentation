"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { vendorKeys, vendorsApi } from "@/entities/vendor";
import {
  fleetInsuranceAddCoverage,
  fleetInsuranceCreatePolicy,
  fleetInsuranceDeleteCoverage,
  fleetInsuranceDeletePolicy,
  fleetInsuranceGetPolicy,
  fleetInsuranceListPolicies,
  fleetInsuranceUpdateCoverage,
  fleetInsuranceUpdatePolicy,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import type {
  CoverageIn,
  CoverageUpdate,
  FleetInsuranceListPoliciesParams,
  PolicyCreate,
  PolicyRead,
  PolicyUpdate,
  VendorCreate,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { entitySelectKeys } from "@/shared/ui/entity-select";

import { fleetInsuranceKeys } from "../api/query-keys";
import { useRefreshOutsideInsurance } from "./use-refresh-outside";

/** `GET /fleet/insurance/policies` — newest term first, not paged. */
export function useInsurancePoliciesQuery(params: FleetInsuranceListPoliciesParams = {}) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  return useQuery({
    queryKey: fleetInsuranceKeys.policies(scopeKey, { ...params }),
    queryFn: () => fleetInsuranceListPolicies(params),
    enabled: Boolean(scopeKey) && canRead,
    staleTime: 60_000,
  });
}

export function useInsurancePolicyQuery(policyUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  return useQuery({
    queryKey: fleetInsuranceKeys.policy(scopeKey, policyUuid),
    queryFn: () => fleetInsuranceGetPolicy(policyUuid),
    enabled: Boolean(scopeKey) && Boolean(policyUuid) && canRead,
    retry: false,
  });
}

/**
 * Policy and coverage writes. Each refreshes the whole fleet insurance slice
 * (`all` is the prefix of `policiesAll`, `coverages`, notices, reports, the
 * schedule check and liability: all of them read policy data) and the truck,
 * trailer and compliance views. Errors are the caller's to show.
 */
export function usePolicyMutations() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refreshOutside = useRefreshOutsideInsurance();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.all(scopeKey) }),
      refreshOutside(),
    ]);
  const seedAndRefresh = (policy: PolicyRead) => {
    queryClient.setQueryData(fleetInsuranceKeys.policy(scopeKey, policy.uuid), policy);
    return refresh();
  };

  const create = useMutation({
    mutationFn: (body: PolicyCreate) => fleetInsuranceCreatePolicy(body),
    onSuccess: seedAndRefresh,
  });
  const update = useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: PolicyUpdate }) =>
      fleetInsuranceUpdatePolicy(uuid, body),
    onSuccess: seedAndRefresh,
  });
  const remove = useMutation({
    mutationFn: (uuid: string) => fleetInsuranceDeletePolicy(uuid),
    onSuccess: (_result, uuid) => {
      queryClient.removeQueries({ queryKey: fleetInsuranceKeys.policy(scopeKey, uuid) });
      return refresh();
    },
  });
  const addCoverage = useMutation({
    mutationFn: ({ policyUuid, body }: { policyUuid: string; body: CoverageIn }) =>
      fleetInsuranceAddCoverage(policyUuid, body),
    onSuccess: seedAndRefresh,
  });
  const updateCoverage = useMutation({
    mutationFn: ({
      policyUuid,
      coverageUuid,
      body,
    }: {
      policyUuid: string;
      coverageUuid: string;
      body: CoverageUpdate;
    }) => fleetInsuranceUpdateCoverage(policyUuid, coverageUuid, body),
    onSuccess: seedAndRefresh,
  });
  const removeCoverage = useMutation({
    mutationFn: ({ policyUuid, coverageUuid }: { policyUuid: string; coverageUuid: string }) =>
      fleetInsuranceDeleteCoverage(policyUuid, coverageUuid),
    onSuccess: seedAndRefresh,
  });

  return { create, update, remove, addCoverage, updateCoverage, removeCoverage };
}

/** Add a missing insurer or agent — the existing `POST /vendors`. */
export function useAddPolicyVendorMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: VendorCreate) => vendorsApi.createVendor(body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vendorKeys.all(scopeKey) }),
        queryClient.invalidateQueries({ queryKey: entitySelectKeys.byType(scopeKey, "vendor") }),
      ]),
  });
}
