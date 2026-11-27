"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringEventsOrientationForm,
  hrHiringEventsSaveOrientationResult,
} from "@/shared/api/generated/hr-hiring-events/hr-hiring-events";
import type { OrientationResultRequest } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import type { QueryScope } from "@/shared/api/create-query-keys";

import { hrCandidatesKeys } from "../api/query-keys";
import { useApplyEventCommandResult } from "./use-candidate-events";

const orientationFormKey = (scopeKey: QueryScope, eventUuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "orientation-result", eventUuid);

/**
 * `GET /hr/hiring/events/{event_uuid}/orientation-result` → `OrientationFormRead`:
 * the event, topics (hazmat gated on the CDL), driver facts, the records to
 * review, the latest saved version and whether "Send to sign" is available.
 * Off without `hiring_case:read`.
 */
export function useOrientationFormQuery(eventUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useQuery({
    queryKey: orientationFormKey(scopeKey, eventUuid),
    queryFn: () => hrHiringEventsOrientationForm(eventUuid),
    enabled: Boolean(scopeKey) && Boolean(eventUuid) && canRead,
  });
}

/**
 * `POST …/orientation-result` — save, or edit by saving a new version. The
 * answer (`EventCommandResult`) goes into the cached case; the events, the
 * Activity feed, the case's tasks (follow-ups become tasks), the Documents
 * grid (the PDF is filed there) and this form refetch. The caller shows a
 * 422's "Before you can save" list and toasts the rest.
 */
export function useSaveOrientationResult(candidateUuid: string, eventUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const applyResult = useApplyEventCommandResult(candidateUuid);

  return useMutation({
    mutationFn: (body: OrientationResultRequest) =>
      hrHiringEventsSaveOrientationResult(eventUuid, body),
    onSuccess: (result) => {
      void applyResult(result);
      for (const queryKey of [
        hrCandidatesKeys.activity(scopeKey, candidateUuid),
        hrCandidatesKeys.sub(scopeKey, "tasks", candidateUuid),
        hrCandidatesKeys.documentsGrid(scopeKey, candidateUuid),
        orientationFormKey(scopeKey, eventUuid),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
