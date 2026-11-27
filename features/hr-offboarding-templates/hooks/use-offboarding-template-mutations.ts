"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingTemplatesApi } from "../api/requests";
import { hrOffboardingTemplatesKeys } from "../api/query-keys";
import type { OffboardingTemplateCreate } from "../model/types";

function useInvalidate() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: hrOffboardingTemplatesKeys.all(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({
        queryKey: hrOffboardingTemplatesKeys.detail(scopeKey, uuid),
      });
    }
  };
}

export function useCreateOffboardingTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: OffboardingTemplateCreate) => hrOffboardingTemplatesApi.create(data),
    onSuccess: (template) => invalidate(template.uuid),
  });
}

/**
 * No "apply template" counterpart to onboarding's — an offboarding template is
 * applied by starting the process on a driver, in one call.
 */
export function useDeleteOffboardingTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, force }: { uuid: string; force?: boolean }) =>
      hrOffboardingTemplatesApi.remove(uuid, force),
    onSuccess: () => invalidate(),
  });
}
