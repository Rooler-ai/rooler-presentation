import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { MatchCandidateRead, MatchResolve } from "@/shared/api/generated/models";
import {
  inspectionsAskDriverAboutMatch,
  inspectionsDismissInspectionMatch,
  inspectionsListInspectionMatches,
  inspectionsRecordMatchAnswer,
  inspectionsResolveInspectionMatch,
} from "@/shared/api/generated/inspections/inspections";

import { invalidateSafetyInspections } from "../api/invalidate-safety-board";
import { inspectionsKeys } from "../api/query-keys";
import { OPEN_MATCHES_FILTER } from "../model/matches";
import { useScopeKey } from "@/shared/tenancy";

/**
 * §33 roadside inspections ↔ drivers (`docs/guides/fleet/01-driver-inspections-matching.md`).
 * The driver tab's read lives in `widgets/driver-inspections`; the
 * "Needs a person" cards are their own list. Errors are the caller's to show
 * with `showApiErrorToast`.
 */

/**
 * "Needs a person" cards. Open ones only by default (the endpoint returns every
 * status otherwise); `driverUuid` narrows to one driver's candidates.
 * `enabled: false` holds the request (e.g. without `inspection:read`).
 */
export function useInspectionMatchesQuery({
  driverUuid,
  includeClosed = false,
  page = 1,
  limit = 50,
  enabled = true,
}: {
  driverUuid?: string;
  includeClosed?: boolean;
  page?: number;
  limit?: number;
  enabled?: boolean;
} = {}) {
  const scopeKey = useScopeKey();
  const params = {
    driver_uuid: driverUuid,
    filters: includeClosed ? undefined : OPEN_MATCHES_FILTER,
    page,
    limit,
  };
  return useQuery({
    queryKey: inspectionsKeys.matches(scopeKey, params),
    queryFn: () => inspectionsListInspectionMatches(params),
    enabled: enabled && Boolean(scopeKey),
    placeholderData: (previous) => previous,
  });
}

/**
 * After a card action: every card list, every driver tab and the inspection
 * lists refetch (no per-driver channel), and so does the Safety › Inspections
 * board — its "Needs attention" queue carries the same cards (BAC-508).
 */
function useRefreshMatches() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () => {
    invalidateSafetyInspections(queryClient, scopeKey);
    return queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
  };
}

/** Link the inspection (or crash) to a driver — any live company driver; `slot` `second` for the co-driver. */
export function useResolveMatchMutation() {
  const refresh = useRefreshMatches();
  return useMutation({
    mutationFn: ({ matchUuid, body }: { matchUuid: string; body: MatchResolve }) =>
      inspectionsResolveInspectionMatch(matchUuid, body),
    onSuccess: () => {
      // Fire and forget: the mutation settles now, the lists refetch behind it.
      void refresh();
    },
  });
}

/** Close the card without linking anyone (final; reason 1–1000 chars). */
export function useDismissMatchMutation() {
  const refresh = useRefreshMatches();
  return useMutation({
    mutationFn: ({ matchUuid, reason }: { matchUuid: string; reason: string }) =>
      inspectionsDismissInspectionMatch(matchUuid, { reason }),
    onSuccess: () => {
      // Fire and forget: the mutation settles now, the lists refetch behind it.
      void refresh();
    },
  });
}

/** Text a driver "were you driving?" (SMS, quiet hours 8 AM–8 PM). Links nothing. */
export function useAskDriverMutation() {
  const refresh = useRefreshMatches();
  return useMutation({
    mutationFn: ({ matchUuid, driverUuid }: { matchUuid: string; driverUuid: string }) =>
      inspectionsAskDriverAboutMatch(matchUuid, { driver_uuid: driverUuid }),
    onSuccess: () => {
      // Fire and forget: the mutation settles now, the lists refetch behind it.
      void refresh();
    },
  });
}

/** Type in the driver's reply (1–2000 chars). The card stays open for someone to link. */
export function useRecordMatchAnswerMutation() {
  const refresh = useRefreshMatches();
  return useMutation({
    mutationFn: ({ matchUuid, answer }: { matchUuid: string; answer: string }) =>
      inspectionsRecordMatchAnswer(matchUuid, { answer }),
    onSuccess: () => {
      // Fire and forget: the mutation settles now, the lists refetch behind it.
      void refresh();
    },
  });
}

export type { MatchCandidateRead };
