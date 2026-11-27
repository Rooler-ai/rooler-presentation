"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingApi } from "../api/requests";
import { hrOffboardingKeys } from "../api/query-keys";
import type {
  CompleteOffboarding,
  OffboardingCancel,
  OffboardingMoveStage,
  OffboardingProcessUpdate,
  StartOffboarding,
} from "../model/types";

/**
 * What a process change makes stale in other slices. Features can't import each
 * other: these are the key roots. Completing releases the driver's truck and
 * trailer; a PATCH with a past `effective_on` ends the contract; cancelling
 * closes the separation cards.
 */
const CONTRACT_END_ROOTS = ["drivers", "trucks", "trailers", "live-board", "task-board"] as const;
const CANCEL_ROOTS = ["drivers", "task-board"] as const;

function useInvalidate(otherRoots: readonly string[] = []) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    for (const root of otherRoots) {
      queryClient.invalidateQueries({ queryKey: [root, scopeKey] });
    }
    queryClient.invalidateQueries({ queryKey: hrOffboardingKeys.all(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({ queryKey: hrOffboardingKeys.detail(scopeKey, uuid) });
    }
  };
}

/**
 * Starts offboarding for a driver. The contract ends after `effective_on`, or
 * now when it is empty or already over. Distinct error cases: 404 (driver not
 * found), 409 (no active contract), 400 (already offboarding / no default
 * template / bad reason), 422 (the separation details).
 */
export function useStartOffboardingMutation() {
  const invalidate = useInvalidate(CONTRACT_END_ROOTS);
  return useMutation({
    mutationFn: ({ driverUuid, data }: { driverUuid: string; data: StartOffboarding }) =>
      hrOffboardingApi.start(driverUuid, data),
    onSuccess: (process) => invalidate(process.uuid),
  });
}

export function useMoveProcessStageMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: OffboardingMoveStage }) =>
      hrOffboardingApi.moveStage(uuid, data),
    onSuccess: (process) => invalidate(process.uuid),
  });
}

export function useCompleteProcessMutation() {
  const invalidate = useInvalidate(CONTRACT_END_ROOTS);
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data?: CompleteOffboarding }) =>
      hrOffboardingApi.complete(uuid, data),
    onSuccess: (process) => invalidate(process.uuid),
  });
}

/** The details at any time; `effective_on` only while the driver still works (422 after). */
export function useUpdateProcessMutation() {
  const invalidate = useInvalidate(CONTRACT_END_ROOTS);
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: OffboardingProcessUpdate }) =>
      hrOffboardingApi.update(uuid, data),
    onSuccess: (process) => invalidate(process.uuid),
  });
}

/** Only while the driver still works: the contract never ended, so nothing is undone. */
export function useCancelProcessMutation() {
  const invalidate = useInvalidate(CANCEL_ROOTS);
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: OffboardingCancel }) =>
      hrOffboardingApi.cancel(uuid, data),
    onSuccess: (process) => invalidate(process.uuid),
  });
}
