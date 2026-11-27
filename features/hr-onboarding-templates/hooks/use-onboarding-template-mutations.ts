"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingTemplatesApi } from "../api/requests";
import { hrOnboardingTemplatesKeys } from "../api/query-keys";
import type { OnboardingApply, OnboardingTemplateCreate } from "../model/types";

function useInvalidate() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: hrOnboardingTemplatesKeys.all(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({
        queryKey: hrOnboardingTemplatesKeys.detail(scopeKey, uuid),
      });
    }
  };
}

export function useCreateOnboardingTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: OnboardingTemplateCreate) => hrOnboardingTemplatesApi.create(data),
    onSuccess: (template) => invalidate(template.uuid),
  });
}

export function useDeleteOnboardingTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => hrOnboardingTemplatesApi.remove(uuid),
    onSuccess: () => invalidate(),
  });
}

export function useApplyOnboardingTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: OnboardingApply }) =>
      hrOnboardingTemplatesApi.apply(uuid, data),
    onSuccess: () => invalidate(),
  });
}
