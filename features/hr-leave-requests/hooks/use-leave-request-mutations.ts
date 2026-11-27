"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import type { LeaveDecision, LeaveRequestCreate } from "@/shared/api/generated/models";

import { hrLeaveRequestsApi } from "../api/requests";
import { hrLeaveRequestsKeys } from "../api/query-keys";
import type { LeaveConvert, LeaveEnd, LeaveRequestUpdate } from "../model/types";

/**
 * Ending or converting a leave moves the driver's dispatch status and opens or
 * closes cards, so other slices' caches go stale. Features can't import each
 * other: these are the key roots of those slices.
 */
function invalidateAfterLeaveChange(queryClient: QueryClient, scopeKey: ScopeKey) {
  void queryClient.invalidateQueries({ queryKey: hrLeaveRequestsKeys.all(scopeKey) });
  for (const root of ["drivers", "live-board", "task-board", "hr-offboarding"]) {
    void queryClient.invalidateQueries({ queryKey: [root, scopeKey] });
  }
}

/** File a leave request on a driver's behalf — it takes the driver's company (no `company_uuid`). */
export function useCreateLeaveRequestMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: LeaveRequestCreate) => hrLeaveRequestsApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrLeaveRequestsKeys.all(scopeKey) });
    },
  });
}

export interface LeaveDecisionVariables {
  uuid: string;
  decision?: LeaveDecision;
}

/** Approve a pending leave request. */
export function useApproveLeaveRequestMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, decision }: LeaveDecisionVariables) =>
      hrLeaveRequestsApi.approve(uuid, decision),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrLeaveRequestsKeys.all(scopeKey) });
    },
  });
}

/** Reject a pending leave request. */
export function useRejectLeaveRequestMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, decision }: LeaveDecisionVariables) =>
      hrLeaveRequestsApi.reject(uuid, decision),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrLeaveRequestsKeys.all(scopeKey) });
    },
  });
}

/** PATCH a pending or approved leave that hasn't ended. */
export function useUpdateLeaveRequestMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: LeaveRequestUpdate }) =>
      hrLeaveRequestsApi.update(uuid, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrLeaveRequestsKeys.all(scopeKey) });
      // The driver's HR tab shows the leave balance, which follows the dates.
      void queryClient.invalidateQueries({ queryKey: ["drivers", scopeKey] });
    },
  });
}

/** End an active leave. The answer carries `return_checklist`. */
export function useEndLeaveRequestMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: LeaveEnd }) =>
      hrLeaveRequestsApi.end(uuid, data),
    onSuccess: () => invalidateAfterLeaveChange(queryClient, scopeKey),
  });
}

/** Start offboarding from an approved leave. The answer has `offboarding_process_uuid`. */
export function useConvertLeaveRequestMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: LeaveConvert }) =>
      hrLeaveRequestsApi.convert(uuid, data),
    onSuccess: () => invalidateAfterLeaveChange(queryClient, scopeKey),
  });
}
