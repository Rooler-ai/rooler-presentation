"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { fleetPtiPublicApi } from "../api/requests";
import { fleetPtiPublicKeys } from "../api/query-keys";
import type { PTIOccurrenceRead, PTIStepAnswer } from "../model/types";

/**
 * Every write below answers with the whole fresh occurrence (same shape the
 * read returns), so the page re-renders off that response directly — no
 * refetch, and nothing to reconcile against an optimistic guess.
 */
function useApplyOccurrence(token: string) {
  const queryClient = useQueryClient();
  const key = fleetPtiPublicKeys.occurrence(token);
  return (occurrence: PTIOccurrenceRead) => queryClient.setQueryData(key, occurrence);
}

export function useAnswerPtiStepMutation(token: string) {
  const apply = useApplyOccurrence(token);
  return useMutation({
    mutationFn: ({ stepUuid, data }: { stepUuid: string; data: PTIStepAnswer }) =>
      fleetPtiPublicApi.answerStep(token, stepUuid, data),
    onSuccess: apply,
  });
}

export function useUploadPtiStepMediaMutation(token: string) {
  const apply = useApplyOccurrence(token);
  return useMutation({
    mutationFn: ({ stepUuid, files }: { stepUuid: string; files: File[] }) =>
      fleetPtiPublicApi.uploadStepMedia(token, stepUuid, files),
    onSuccess: apply,
  });
}

export function useDeletePtiStepMediaMutation(token: string) {
  const apply = useApplyOccurrence(token);
  return useMutation({
    mutationFn: ({ stepUuid, fileUuid }: { stepUuid: string; fileUuid: string }) =>
      fleetPtiPublicApi.deleteStepMedia(token, stepUuid, fileUuid),
    onSuccess: apply,
  });
}

export function useSubmitPtiMutation(token: string) {
  const apply = useApplyOccurrence(token);
  return useMutation({
    mutationFn: () => fleetPtiPublicApi.submit(token),
    onSuccess: apply,
  });
}
