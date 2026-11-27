import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  claimsGetClaim,
  claimsGetIncidentFile,
  claimsGetInjury,
  claimsListClaimActivities,
  claimsListClaimTasks,
  claimsListInsurancePolicies,
} from "@/shared/api/generated/claims/claims";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { claimDetailKeys } from "../api/query-keys";
import type { ActivityGroup } from "../lib/claim-labels";
import { useScopeKey } from "@/shared/tenancy";

/** `GET /claims/{uuid}` → `ClaimDetailRead`. */
export const useClaimDetailQuery = (claimUuid: string) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.detail(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsGetClaim(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead,
  });
};

/**
 * Stage template tasks and custom tasks. `ready`: wait for the claim detail — its
 * request is what ticks off the tasks whose facts are already in (BAC-563 #12), and
 * `GET …/tasks` doesn't, so a parallel first load would show them still open.
 */
export const useClaimTasksQuery = (claimUuid: string, ready = true) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.tasks(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsListClaimTasks(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead && ready,
  });
};

/** Activity, newest first, with the filter counts (counts ignore the group). */
export const useClaimActivitiesQuery = (claimUuid: string, group: ActivityGroup) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.activities(scopeKey, claimUuid, group),
    queryFn: ({ signal }) => claimsListClaimActivities(claimUuid, { group }, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead,
    placeholderData: keepPreviousData,
  });
};

/**
 * Driver injury details. Only asked for when the viewer may have medical
 * access (`enabled`); a 403 anyway means "not for you" — the section hides.
 */
export const useClaimInjuryQuery = (claimUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: claimDetailKeys.injury(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsGetInjury(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && enabled,
    retry: false,
  });
};

/** The company's insurance policies — the Insurance card's picker. */
export const useInsurancePoliciesQuery = (enabled: boolean) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.policies(scopeKey),
    queryFn: ({ signal }) => claimsListInsurancePolicies({ signal }),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
};

/** The claim's incident file (Main › Linked records); idle without one. */
export const useClaimIncidentFileQuery = (fileUuid: string | null) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.incidentFile(scopeKey, fileUuid ?? ""),
    queryFn: ({ signal }) => claimsGetIncidentFile(fileUuid!, { signal }),
    enabled: Boolean(scopeKey && fileUuid) && canRead,
  });
};
