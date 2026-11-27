"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingApi } from "../api/requests";
import { hrOnboardingKeys } from "../api/query-keys";
import type { MoveStage, OnboardingCancel } from "../model/types";

function useInvalidate() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: hrOnboardingKeys.all(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({ queryKey: hrOnboardingKeys.detail(scopeKey, uuid) });
    }
  };
}

export function useStartProcessMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => hrOnboardingApi.start(uuid),
    onSuccess: (process) => invalidate(process.uuid),
  });
}

export function useMoveProcessStageMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: MoveStage }) =>
      hrOnboardingApi.moveStage(uuid, data),
    onSuccess: (process) => invalidate(process.uuid),
  });
}

export function useCompleteProcessMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => hrOnboardingApi.complete(uuid),
    onSuccess: (process) => invalidate(process.uuid),
  });
}

export function useCancelProcessMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: OnboardingCancel }) =>
      hrOnboardingApi.cancel(uuid, data),
    onSuccess: (process) => invalidate(process.uuid),
  });
}
