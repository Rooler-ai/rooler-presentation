"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { companiesGetCompany } from "@/shared/api/generated/companies/companies";
import type {
  AssignDriverRequest,
  ReviewRequest,
  SafetyEventDetail,
  SafetyEventSettingsUpdate,
  SafetyEventsListDriverEventsStatus,
} from "@/shared/api/generated/models";
import {
  safetyEventsAssignSafetyEventDriver,
  safetyEventsDriverEventsSummary,
  safetyEventsGetSafetyEvent,
  safetyEventsGetSafetyEventSettings,
  safetyEventsListDriverEvents,
  safetyEventsListSafetyEvents,
  safetyEventsRequestCoachingCall,
  safetyEventsReviewSafetyEvent,
  safetyEventsUpdateSafetyEventSettings,
} from "@/shared/api/generated/safety-events/safety-events";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { safetyEventKeys } from "../api/query-keys";
import { newestFirst, type EventPeriod } from "../model/review";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

const PAGE_SIZE = 50;

/**
 * After any write: the events area (queue, detail, driver tab and its summary,
 * settings) and the Safety summary behind the tab badges. Realtime is off on
 * the backend for now, so this is what keeps every open view current.
 */
function useInvalidateEvents() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: safetyEventKeys.root(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) }),
    ]);
}

/**
 * The company's IANA zone — event times show in it. The one selected company
 * (or the organization's only one); under several there is no one clock. Falls
 * back to the viewer's while loading, unreadable or under several companies.
 */
export function useCompanyTimeZone(): string | null {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();
  const { data } = useQuery({
    queryKey: safetyEventKeys.companyTimeZone(scopeKey, companyUuid),
    queryFn: async () => (await companiesGetCompany(companyUuid!)).timezone ?? null,
    enabled: Boolean(companyUuid),
    staleTime: Infinity,
    retry: false,
  });
  return data ?? null;
}

/** Company queue (`GET /safety/events`, querykit): one row per provider alert. */
export function useSafetyEventsQueue(params: { filters?: string; sort?: string; search?: string }) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useInfiniteListQuery({
    queryKey: safetyEventKeys.list(scopeKey, params),
    queryFn: (page) => safetyEventsListSafetyEvents({ ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** One event with its alerts, review history and what the caller may do. */
export function useSafetyEventDetail(eventUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useQuery({
    queryKey: safetyEventKeys.detail(scopeKey, eventUuid ?? ""),
    queryFn: () => safetyEventsGetSafetyEvent(eventUuid!),
    enabled: Boolean(scopeKey) && Boolean(eventUuid) && canRead,
  });
}

/** The driver tab's grouped list for a period, newest first. */
export function useDriverSafetyEvents(
  driverUuid: string,
  params: {
    period: EventPeriod;
    status?: SafetyEventsListDriverEventsStatus;
    behavior?: string | null;
  },
) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useInfiniteListQuery({
    queryKey: safetyEventKeys.driverList(scopeKey, driverUuid, params),
    queryFn: (page) =>
      safetyEventsListDriverEvents(driverUuid, { ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

/** Cards, chips, the tab badge and the score effect for one period. */
export function useDriverEventsSummary(driverUuid: string, period: EventPeriod) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useQuery({
    queryKey: safetyEventKeys.driverSummary(scopeKey, driverUuid, period),
    queryFn: () => safetyEventsDriverEventsSummary(driverUuid, { period }),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

/**
 * The driver page's Events tab count: open events of the last 12 months
 * (`open_badge`, the same in every period's summary — the default period's
 * call is shared with the tab). `undefined` at 0 or without access, so the
 * badge hides.
 */
export function useDriverEventsOpenBadge(driverUuid: string): number | undefined {
  const { data } = useDriverEventsSummary(driverUuid, "90d");
  return data && data.open_badge > 0 ? data.open_badge : undefined;
}

/** POST `/review` — every action applies to all alerts of the group. */
export function useReviewSafetyEvent(eventUuid: string) {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: (body: ReviewRequest) => safetyEventsReviewSafetyEvent(eventUuid, body),
    onSuccess: () => invalidate(),
    // A 409 ("This event is dismissed; it can't be marked coached now.") is shown as sent.
    onError: (error) => showApiErrorToast(error, "Couldn't update the event"),
  });
}

export function useAssignSafetyEventDriver(eventUuid: string) {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: (body: AssignDriverRequest) => safetyEventsAssignSafetyEventDriver(eventUuid, body),
    onSuccess: () => invalidate(),
    onError: (error) => showApiErrorToast(error, "Couldn't assign the driver"),
  });
}

/** "Set up a call with {driver}" — the assistant texts the driver to book it. */
export function useRequestCoachingCall(eventUuid: string) {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: () => safetyEventsRequestCoachingCall(eventUuid, {}),
    onSuccess: (detail: SafetyEventDetail) => {
      void invalidate();
      const driver = detail.driver?.full_name?.split(/\s+/)[0] || "the driver";
      // The history gains a `call_requested` row; its note names who the call is with.
      const callRow = newestFirst(detail.reviews ?? []).find(
        (row) => row.action === "call_requested",
      );
      const withWhom = callRow?.by?.full_name;
      showSuccessToast(
        withWhom
          ? `The assistant is texting ${driver} to set up a 10-minute call with ${withWhom}.`
          : `The assistant is texting ${driver} to set up a 10-minute call.`,
      );
    },
    onError: (error) => showApiErrorToast(error, "Couldn't set up the call"),
  });
}

/** Telegram forwarding choices (`GET /safety/events/settings`). */
export function useSafetyEventSettings() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useQuery({
    queryKey: safetyEventKeys.settings(scopeKey),
    queryFn: () => safetyEventsGetSafetyEventSettings(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `PATCH /safety/events/settings` with only what changed. The page's form
 * handles a failure itself (422 onto the fields, a toast otherwise).
 */
export function useUpdateSafetyEventSettings() {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationKey: ["safety-events", "settings", "update"],
    mutationFn: (body: SafetyEventSettingsUpdate) => safetyEventsUpdateSafetyEventSettings(body),
    onSuccess: () => invalidate(),
  });
}

/** Refreshes `safety_groups` after a group write on the Telegram side. */
export function useInvalidateSafetyEventSettings() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: safetyEventKeys.settings(scopeKey) });
}
