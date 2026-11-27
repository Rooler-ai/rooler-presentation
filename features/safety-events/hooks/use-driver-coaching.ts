"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import type { CoachEventsRequest, SafetyEventRow } from "@/shared/api/generated/models";
import { safetyEventsCoachDriverEvents } from "@/shared/api/generated/safety-events/safety-events";
import { safetyTrainingListTrainingAssignments } from "@/shared/api/generated/safety-training/safety-training";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { safetyEventKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/** The coach endpoint takes 1–100 events. */
export const COACH_EVENTS_LIMIT = 100;

/** An event the coach dialog lists: the open coaching's events carry no `detail`. */
export type CoachableEvent = Pick<SafetyEventRow, "uuid" | "occurred_at" | "label"> & {
  detail?: string | null;
};

/**
 * The driver's open coaching (`status = assigned`, one per driver) and its
 * events that still need coaching — the "Coach N events" button and its
 * checklist. Every event marked needs coaching joins it however old, so this
 * is the full list (handoff 10); coached ones stay on the assignment and are
 * left out. Reviewers only.
 */
export function useCoachableDriverEvents(driverUuid: string) {
  const scopeKey = useScopeKey();
  const canReview = useCan(PERMISSIONS.SAFETY_EVENT_REVIEW);
  return useQuery({
    queryKey: safetyEventKeys.driverCoachable(scopeKey, driverUuid),
    queryFn: async () => {
      const page = await safetyTrainingListTrainingAssignments({
        filters: JSON.stringify({
          "driver.uuid": { $eq: driverUuid },
          status: { $eq: "assigned" },
          // Lessons are training assignments too (handoff 15): only the coaching.
          trigger: { $eq: "safety_event" },
        }),
        limit: 1,
      });
      const assignment = page.items?.[0] ?? null;
      const events: CoachableEvent[] = (assignment?.events ?? [])
        .filter((event) => event.review_status === "coachable")
        .slice(0, COACH_EVENTS_LIMIT);
      return { assignment, events };
    },
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canReview,
  });
}

/**
 * POST `/safety/drivers/{uuid}/events/coach` — several events with one note.
 * All or nothing: a 404 / 422 / 409 carries the server's sentence, shown as sent.
 */
export function useCoachDriverEvents(driverUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (body: CoachEventsRequest) => safetyEventsCoachDriverEvents(driverUuid, body),
    onSuccess: (_rows, body) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: safetyEventKeys.root(scopeKey) }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) }),
      ]);
      const count = body.event_uuids.length;
      showSuccessToast(
        `Coached ${count} ${count === 1 ? "event" : "events"}. The driver gets one note in the app.`,
      );
    },
    onError: (error) => showApiErrorToast(error, "Couldn't coach the events"),
  });
}
