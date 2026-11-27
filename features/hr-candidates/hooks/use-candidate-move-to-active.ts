"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringCasesGetHireGate,
  hrHiringCasesMoveHiringCaseToActive,
} from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import type { MoveToActiveRequest } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * Move to Active — the hiring case's one hire command (guides 02 / 08). It
 * creates the driver, or reactivates the person's earlier driver row here, with
 * an ACTIVE contract, and closes the case as hired. It replaces the legacy
 * `/hr/candidates/{uuid}/hire` (pending contract + onboarding template).
 */

/** All three: the command creates the driver and its contract as well as hiring the case. */
export function useCanMoveToActive() {
  const canHire = useCan(PERMISSIONS.HIRING_CASE_HIRE);
  const canCreateDriver = useCan(PERMISSIONS.DRIVER_CREATE);
  const canCreateContract = useCan(PERMISSIONS.DRIVER_CONTRACTS_CREATE);
  return canHire && canCreateDriver && canCreateContract;
}

/**
 * What still blocks the hire (`GET …/hire-gate`): the reasons as written, the
 * open steps, overrides on file and what continues after hire (PEV). The read
 * can't judge the hire date and pay terms — the command checks those. Always
 * read fresh: the dialog opens on what blocks the hire right now.
 */
export function useCandidateHireGateQuery(uuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.hireGate(scopeKey, uuid),
    queryFn: () => hrHiringCasesGetHireGate(uuid),
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
    staleTime: 0,
    refetchOnMount: "always",
  });
}

/** The hire itself. A hire changes the case, its steps and the candidate row, so the whole candidate scope refetches. */
export function useMoveToActiveMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["hr-candidates", "move-to-active"],
    mutationFn: ({ uuid, data }: { uuid: string; data: MoveToActiveRequest }) =>
      hrHiringCasesMoveHiringCaseToActive(uuid, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) }),
  });
}
