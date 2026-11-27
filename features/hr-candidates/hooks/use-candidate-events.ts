"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringEventsAcceptCdl,
  hrHiringEventsCancelEvent,
  hrHiringEventsClearResult,
  hrHiringEventsListCaseEvents,
  hrHiringEventsRecordResult,
  hrHiringEventsRescheduleEvent,
  hrHiringEventsScheduleEvent,
} from "@/shared/api/generated/hr-hiring-events/hr-hiring-events";
import type {
  AcceptCdlRequest,
  CaseDetailRead,
  EventCommandResult,
  EventRescheduleRequest,
  EventResultRequest,
  EventScheduleRequest,
  StepRead,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import type { QueryScope } from "@/shared/api/create-query-keys";

import { hrCandidatesKeys } from "../api/query-keys";
import { usePatchHiringCase } from "./use-step-command-mutation";

/**
 * The candidate's orientation and road test events (docs/guides/hr/02b). The
 * candidate uuid is the case uuid.
 */
export const candidateEventsKey = (scopeKey: QueryScope, candidateUuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "events", candidateUuid);

/**
 * `GET /hr/hiring/events/cases/{case_uuid}` → `CaseEventsRead`: the live event
 * per step (`live.orientation`, `live.road_test`, null when none) plus the
 * history. Off without `hiring_case:read`.
 */
export function useCandidateEventsQuery(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useQuery({
    queryKey: candidateEventsKey(scopeKey, candidateUuid),
    queryFn: () => hrHiringEventsListCaseEvents(candidateUuid),
    enabled: Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
  });
}

/** Swaps `step` into the tree wherever its key sits (orientation is top level today). */
const replaceStep = (steps: StepRead[], step: StepRead): StepRead[] =>
  steps.map((s) =>
    s.step_key === step.step_key
      ? step
      : s.children?.length
        ? { ...s, children: replaceStep(s.children, step) }
        : s,
  );

/**
 * Writes an `EventCommandResult` into the cached case — the ONE step it moved
 * swapped into the tree, blockers / progress / stage as is — and refetches
 * the events list. Shared by the inline commands and the Record orientation page.
 */
export function useApplyEventCommandResult(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const patchCase = usePatchHiringCase(candidateUuid);

  return (result: EventCommandResult) => {
    const current = queryClient.getQueryData<CaseDetailRead>(
      hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
    );
    const step = result.step;
    const { done, total } = result.progress;
    patchCase({
      steps: current && step ? replaceStep(current.steps, step) : undefined,
      blockers: result.blockers,
      progress: typeof done === "number" && typeof total === "number" ? { done, total } : undefined,
      stage: result.stage,
    });
    return queryClient.invalidateQueries({
      queryKey: candidateEventsKey(scopeKey, candidateUuid),
    });
  };
}

/**
 * The event commands — Schedule, Reschedule, Cancel, Record result, Change
 * (clear the result) and Accept CDL instead. Every one answers
 * `EventCommandResult`: the ONE step it moved (not the tree), blockers,
 * progress and stage. The step is swapped into the cached case's tree, the
 * rest patched as is, so the Pipeline tab updates without a refetch; the
 * events list refetches (a reschedule replaces the live event). The caller
 * toasts errors with `showApiErrorToast` (409 / 422 details are user-ready).
 */
export function useCandidateEventMutations(candidateUuid: string) {
  const onSuccess = useApplyEventCommandResult(candidateUuid);

  const schedule = useMutation({
    mutationFn: (body: Omit<EventScheduleRequest, "case_uuid">) =>
      hrHiringEventsScheduleEvent({ ...body, case_uuid: candidateUuid }),
    onSuccess,
  });

  const reschedule = useMutation({
    mutationFn: ({ eventUuid, body }: { eventUuid: string; body: EventRescheduleRequest }) =>
      hrHiringEventsRescheduleEvent(eventUuid, body),
    onSuccess,
  });

  const cancel = useMutation({
    mutationFn: ({ eventUuid, reason }: { eventUuid: string; reason?: string }) =>
      hrHiringEventsCancelEvent(eventUuid, reason ? { reason } : null),
    onSuccess,
  });

  const recordResult = useMutation({
    mutationFn: ({ eventUuid, body }: { eventUuid: string; body: EventResultRequest }) =>
      hrHiringEventsRecordResult(eventUuid, body),
    onSuccess,
  });

  const clearResult = useMutation({
    mutationFn: ({ eventUuid, reason }: { eventUuid: string; reason?: string }) =>
      hrHiringEventsClearResult(eventUuid, reason ? { reason } : null),
    onSuccess,
  });

  const acceptCdl = useMutation({
    mutationFn: (body: Omit<AcceptCdlRequest, "case_uuid">) =>
      hrHiringEventsAcceptCdl({ ...body, case_uuid: candidateUuid }),
    onSuccess,
  });

  return { schedule, reschedule, cancel, recordResult, clearResult, acceptCdl };
}
