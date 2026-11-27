"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingTemplatesApi } from "../api/requests";
import { hrOffboardingTemplatesKeys } from "../api/query-keys";
import type { OffboardingReasonCreate, OffboardingReasonUpdate } from "../model/types";

function useInvalidateReasons() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    queryClient.invalidateQueries({
      queryKey: hrOffboardingTemplatesKeys.sub(scopeKey, "reasons"),
    });
}

export function useCreateOffboardingReasonMutation() {
  const invalidate = useInvalidateReasons();
  return useMutation({
    mutationFn: (data: OffboardingReasonCreate) => hrOffboardingTemplatesApi.createReason(data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateOffboardingReasonMutation() {
  const invalidate = useInvalidateReasons();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: OffboardingReasonUpdate }) =>
      hrOffboardingTemplatesApi.updateReason(uuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteOffboardingReasonMutation() {
  const invalidate = useInvalidateReasons();
  return useMutation({
    mutationFn: (uuid: string) => hrOffboardingTemplatesApi.removeReason(uuid),
    onSuccess: () => invalidate(),
  });
}
