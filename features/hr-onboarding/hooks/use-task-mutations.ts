"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingApi } from "../api/requests";
import { hrOnboardingKeys } from "../api/query-keys";
import type {
  BodyHrOnboardingUploadOnboardingTaskDocument,
  DocumentApprove,
  TaskBlock,
  TaskComplete,
} from "../model/types";

/**
 * Task mutations don't return the parent process — they return the updated
 * task instance only. So we invalidate the whole onboarding scope; the
 * detail view's process query refetches and we get the fresh stages tree.
 */
function useInvalidateAll() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: hrOnboardingKeys.all(scopeKey) });
}

export function useCompleteTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: TaskComplete }) =>
      hrOnboardingApi.completeTask(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useUncompleteTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (taskUuid: string) => hrOnboardingApi.uncompleteTask(taskUuid),
    onSuccess: () => invalidate(),
  });
}

export function useBlockTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: TaskBlock }) =>
      hrOnboardingApi.blockTask(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useSkipTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (taskUuid: string) => hrOnboardingApi.skipTask(taskUuid),
    onSuccess: () => invalidate(),
  });
}

export function useUploadTaskDocumentMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({
      taskUuid,
      data,
    }: {
      taskUuid: string;
      data: BodyHrOnboardingUploadOnboardingTaskDocument;
    }) => hrOnboardingApi.uploadTaskDocument(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useApproveTaskDocumentMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: DocumentApprove }) =>
      hrOnboardingApi.approveTaskDocument(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}
