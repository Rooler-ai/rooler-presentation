"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { HiringStage } from "@/entities/hr-pipeline";
import type {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  CandidateUpdate,
  CaseCreate,
} from "@/shared/api/generated/models";

import { hrCandidatesApi } from "../api/requests";
import { hrCandidatesKeys } from "../api/query-keys";

/**
 * Move a candidate to another hiring stage (`POST /hr/candidates/{uuid}/move`).
 * A move back a stage needs a `reason` (the backend answers 422 without one);
 * a forward move answers 409 naming the steps still open.
 */
export function useMoveCandidateMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, stage, reason }: { uuid: string; stage: HiringStage; reason?: string }) =>
      hrCandidatesApi.move(uuid, { stage, reason: reason ?? null }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) });
    },
  });
}

/**
 * "Add candidate": start a hiring case by hand (`POST /hr/hiring-cases`). The
 * response is the new case's `CaseDetailRead`, seeded into the hiring-case
 * cache so the candidate page it opens draws its pipeline at once (it still
 * revalidates); the list and board refetch to show the new row.
 */
export function useCreateCandidateMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    /** `companyUuid` — the target company (`useTargetCompanyUuid`); `null` keeps the page's selection. */
    mutationFn: ({ data, companyUuid }: { data: CaseCreate; companyUuid: string | null }) =>
      hrCandidatesApi.create(data, companyUuid),
    onSuccess: (created) => {
      queryClient.setQueryData(hrCandidatesKeys.hiringCase(scopeKey, created.uuid), created);
      void queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) });
    },
  });
}

/** PATCH a candidate's profile fields (not board moves — those have own endpoints). */
export function useUpdateCandidateMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: CandidateUpdate }) =>
      hrCandidatesApi.update(uuid, data),
    onSuccess: (updated: CandidateRead, variables) => {
      queryClient.setQueryData(hrCandidatesKeys.detail(scopeKey, variables.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) });
    },
  });
}
