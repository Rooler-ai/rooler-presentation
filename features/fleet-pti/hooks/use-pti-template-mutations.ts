"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { fleetPtiApi } from "../api/requests";
import { fleetPtiKeys } from "../api/query-keys";
import type { PTITemplateCreate, PTITemplateUpdate } from "../model/types";

function useInvalidate() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: fleetPtiKeys.all(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({ queryKey: fleetPtiKeys.detail(scopeKey, uuid) });
    }
  };
}

export function useCreatePtiTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: PTITemplateCreate) => fleetPtiApi.create(data),
    onSuccess: () => invalidate(),
  });
}

/** Bulk save — sends the full template plus its complete `steps` array in one PATCH. */
export function useUpdatePtiTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: PTITemplateUpdate }) =>
      fleetPtiApi.update(uuid, data),
    onSuccess: (_r, { uuid }) => invalidate(uuid),
  });
}

/**
 * Makes a template its company's default checklist (the one a new schedule
 * starts on). The backend clears the previous default, so the whole list refetches.
 */
export function useMakeDefaultPtiTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => fleetPtiApi.update(uuid, { is_default: true }),
    onSuccess: (_r, uuid) => {
      invalidate(uuid);
      showSuccessToast("Default checklist changed");
    },
    onError: (error) => showApiErrorToast(error),
  });
}

export function useDeletePtiTemplateMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => fleetPtiApi.remove(uuid),
    onSuccess: () => invalidate(),
  });
}

/**
 * Uploads a step's instruction image. Scoped to the template, not the step —
 * it never creates or touches a step row, so it works the same for a step
 * that isn't saved yet. The template itself must already have a uuid (an
 * unsaved "new" template has none), so the step editor only offers this once
 * the template has been saved at least once.
 */
export function useUploadPtiTemplateInstructionImageMutation() {
  return useMutation({
    mutationFn: ({ templateUuid, image }: { templateUuid: string; image: File }) =>
      fleetPtiApi.uploadInstructionImage(templateUuid, image),
  });
}
