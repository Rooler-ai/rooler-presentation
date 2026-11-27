"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import {
  fleetInsuranceAcordFields,
  fleetInsuranceCancelNotice,
  fleetInsuranceGetNotice,
  fleetInsuranceListNotices,
  fleetInsuranceSendNotice,
  fleetInsuranceToldInsurer,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import type {
  FleetInsuranceListNoticesParams,
  NoticeCancelIn,
  NoticeSendIn,
  NoticeToldIn,
} from "@/shared/api/generated/models";

import { fleetInsuranceKeys } from "../api/query-keys";
import { useRefreshOutsideInsurance } from "./use-refresh-outside";
import { useScopeKey } from "@/shared/tenancy";

const PAGE_SIZE = 50;

/** The Notices tab's list — querykit filters / sort / search (the table picks the default sort, `noticesSortParam`). */
export function useInfiniteNoticesQuery(params: Omit<FleetInsuranceListNoticesParams, "page">) {
  const scopeKey = useScopeKey();
  return useInfiniteListQuery({
    queryKey: fleetInsuranceKeys.notices(scopeKey, { ...params, _infinite: true }),
    queryFn: (page) => fleetInsuranceListNotices({ ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey),
  });
}

export function useNoticeQuery(noticeUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetInsuranceKeys.notice(scopeKey, noticeUuid ?? ""),
    queryFn: () => fleetInsuranceGetNotice(noticeUuid as string),
    enabled: Boolean(scopeKey && noticeUuid),
  });
}

/** ACORD 129 column order + labels — static, so cached for the session. */
export function useAcordFieldsQuery(enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetInsuranceKeys.acordFields(scopeKey),
    queryFn: () => fleetInsuranceAcordFields(),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: Infinity,
  });
}

/**
 * A notice changes the unit's coverage status, the compliance items and the
 * task board's "Send the insurer notice" card — refresh the whole insurance
 * slice, not just the notice, and the truck / trailer insurance cards and
 * compliance outside it.
 */
function useInvalidateInsurance() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const refreshOutside = useRefreshOutsideInsurance();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.all(scopeKey) }),
      refreshOutside(),
    ]);
}

export function useSendNoticeMutation() {
  const invalidate = useInvalidateInsurance();
  return useMutation({
    mutationKey: ["fleet-insurance", "notices", "send"],
    mutationFn: ({ noticeUuid, body }: { noticeUuid: string; body: NoticeSendIn }) =>
      fleetInsuranceSendNotice(noticeUuid, body),
    onSettled: invalidate,
  });
}

export function useToldInsurerMutation() {
  const invalidate = useInvalidateInsurance();
  return useMutation({
    mutationKey: ["fleet-insurance", "notices", "told"],
    mutationFn: ({ noticeUuid, body }: { noticeUuid: string; body: NoticeToldIn }) =>
      fleetInsuranceToldInsurer(noticeUuid, body),
    onSettled: invalidate,
  });
}

export function useCancelNoticeMutation() {
  const invalidate = useInvalidateInsurance();
  return useMutation({
    mutationKey: ["fleet-insurance", "notices", "cancel"],
    mutationFn: ({ noticeUuid, body }: { noticeUuid: string; body: NoticeCancelIn }) =>
      fleetInsuranceCancelNotice(noticeUuid, body),
    onSettled: invalidate,
  });
}
