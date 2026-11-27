"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type {
  TrainingAssignmentCreate,
  TrainingAssignmentUpdate,
  TrainingExcuseCreate,
  TrainingResultCreate,
} from "@/shared/api/generated/models";
import {
  safetyTrainingCreateTrainingAssignment,
  safetyTrainingDriverTraining,
  safetyTrainingExcuseTraining,
  safetyTrainingGetTrainingAssignment,
  safetyTrainingListTrainingAssignments,
  safetyTrainingRecordTrainingResult,
  safetyTrainingUpdateTrainingAssignment,
} from "@/shared/api/generated/safety-training/safety-training";
import { settingsSafetyTrainingListTrainingLessons } from "@/shared/api/generated/settings-—-safety-training/settings-—-safety-training";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { safetyEventKeys } from "../api/query-keys";
import { trainingResultMessage } from "../model/training";

const PAGE_SIZE = 50;

/** Reads take `safety_event:read` or `training:manage` (handoff 15). */
function useCanReadTraining(): boolean {
  const canReadEvents = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  const canManage = useCan(PERMISSIONS.TRAINING_MANAGE);
  return canReadEvents || canManage;
}

/** Safety › Coaching & training (`GET /safety/training-assignments`, querykit). */
export function useTrainingAssignments(params: { filters?: string; sort?: string }) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadTraining();
  return useInfiniteListQuery({
    queryKey: safetyEventKeys.coachingList(scopeKey, params),
    queryFn: (page) => safetyTrainingListTrainingAssignments({ ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `GET /safety/training-assignments/{uuid}` — one coaching or lesson, for a
 * deep link (`?assignment=`) whose row isn't on the loaded page of the queue.
 */
export function useTrainingAssignment(assignmentUuid: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadTraining();
  return useQuery({
    queryKey: safetyEventKeys.coachingDetail(scopeKey, assignmentUuid ?? ""),
    queryFn: () => safetyTrainingGetTrainingAssignment(assignmentUuid ?? ""),
    enabled: Boolean(scopeKey) && canRead && Boolean(assignmentUuid),
  });
}

/** The driver's training history in the selected companies, newest first (lessons and coaching). */
export function useDriverTraining(driverUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadTraining();
  return useQuery({
    queryKey: safetyEventKeys.driverTraining(scopeKey, driverUuid),
    queryFn: () => safetyTrainingDriverTraining(driverUuid),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

/**
 * One company's active lessons (`GET /settings/safety/training-lessons?active=true`) for the
 * Assign a lesson picker. The route wants exactly one company, so the request is pinned to
 * `companyUuid`; nothing loads until one is chosen.
 */
export function useTrainingLessonOptions(companyUuid: string | null) {
  const scopeKey = useScopeKey();
  const canManage = useCan(PERMISSIONS.TRAINING_MANAGE);
  return useQuery({
    queryKey: safetyEventKeys.trainingLessons(scopeKey, companyUuid),
    queryFn: () =>
      settingsSafetyTrainingListTrainingLessons(
        { active: true },
        companyRequestOptions(companyUuid),
      ),
    enabled: Boolean(scopeKey) && Boolean(companyUuid) && canManage,
  });
}

/** Every training read sits under the events root — the queue, the detail and the driver card. */
function useInvalidateTraining() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: safetyEventKeys.root(scopeKey) });
}

/**
 * `PATCH /safety/training-assignments/{uuid}` — a new coach and / or due date;
 * for a lesson also the delivery and the booked time (`scheduled_at`, null
 * clears it). A closed one answers 409; the toast shows the server's sentence.
 */
export function useUpdateTrainingAssignment(assignmentUuid: string, successMessage = "Saved") {
  const invalidate = useInvalidateTraining();
  return useMutation({
    mutationKey: ["safety-training", "update", assignmentUuid],
    mutationFn: (body: TrainingAssignmentUpdate) =>
      safetyTrainingUpdateTrainingAssignment(assignmentUuid, body),
    onSuccess: () => {
      showSuccessToast(successMessage);
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the changes"),
  });
}

/**
 * `POST /safety/training-assignments` — assign a lesson by hand, pinned to the
 * company the form chose (the driver must work for it). 409 "already open" and
 * 422 "no coach" are shown as the server says them.
 */
export function useCreateTrainingAssignment() {
  const invalidate = useInvalidateTraining();
  return useMutation({
    mutationKey: ["safety-training", "create"],
    mutationFn: ({ body, companyUuid }: { body: TrainingAssignmentCreate; companyUuid: string }) =>
      safetyTrainingCreateTrainingAssignment(body, companyRequestOptions(companyUuid)),
    onSuccess: (created) => {
      showSuccessToast(created.lesson?.title ? `${created.lesson.title} assigned` : "Assigned");
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't assign the lesson"),
  });
}

/** `POST …/result` — a call, a session or an outside quiz's score; the toast says what follows. */
export function useRecordTrainingResult(assignmentUuid: string) {
  const invalidate = useInvalidateTraining();
  return useMutation({
    mutationKey: ["safety-training", "result", assignmentUuid],
    mutationFn: (body: TrainingResultCreate) =>
      safetyTrainingRecordTrainingResult(assignmentUuid, body),
    onSuccess: (read) => {
      showSuccessToast(trainingResultMessage(read.result));
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't record the result"),
  });
}

/** `POST …/excuse` — close a lesson without it, with a reason. */
export function useExcuseTraining(assignmentUuid: string) {
  const invalidate = useInvalidateTraining();
  return useMutation({
    mutationKey: ["safety-training", "excuse", assignmentUuid],
    mutationFn: (body: TrainingExcuseCreate) => safetyTrainingExcuseTraining(assignmentUuid, body),
    onSuccess: () => {
      showSuccessToast("Lesson excused");
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't excuse the lesson"),
  });
}
