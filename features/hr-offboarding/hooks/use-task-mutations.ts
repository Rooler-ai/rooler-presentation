"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingApi } from "../api/requests";
import { hrOffboardingKeys } from "../api/query-keys";
import type {
  BodyHrOffboardingUploadOffboardingTaskDocumentRoute,
  OffboardingDocumentApprove,
  OffboardingTaskBlock,
  OffboardingTaskComplete,
  ScheduleTask,
} from "../model/types";

/**
 * Task mutations don't return the parent process — they return the updated
 * task instance only. So we invalidate the whole offboarding scope; the
 * detail view's process query refetches and we get the fresh stages tree.
 */
function useInvalidateAll() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: hrOffboardingKeys.all(scopeKey) });
}

export function useCompleteTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: OffboardingTaskComplete }) =>
      hrOffboardingApi.completeTask(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useUncompleteTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (taskUuid: string) => hrOffboardingApi.uncompleteTask(taskUuid),
    onSuccess: () => invalidate(),
  });
}

export function useBlockTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: OffboardingTaskBlock }) =>
      hrOffboardingApi.blockTask(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useSkipTaskMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (taskUuid: string) => hrOffboardingApi.skipTask(taskUuid),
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
      data: BodyHrOffboardingUploadOffboardingTaskDocumentRoute;
    }) => hrOffboardingApi.uploadTaskDocument(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useApproveTaskDocumentMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: OffboardingDocumentApprove }) =>
      hrOffboardingApi.approveTaskDocument(taskUuid, data),
    onSuccess: () => invalidate(),
  });
}

/**
 * Records the appointment for a task. Callable on any task — the
 * `requires_scheduling` flag only decides whether completion is blocked
 * without it, not whether the field can be filled in.
 */
export function useScheduleTaskMutation() {
  const invalidate = useInvalidateAll();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: ScheduleTask }) =>
      hrOffboardingApi.scheduleTask(taskUuid, data),
    onSuccess: () => {
      // Scheduling books or moves a yard visit; features can't import that slice's keys.
      void queryClient.invalidateQueries({ queryKey: ["yard-visits", scopeKey] });
      return invalidate();
    },
  });
}
