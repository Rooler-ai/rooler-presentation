"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety/api";
import type {
  ConvictionNoticePaper,
  ConvictionNoticeRead,
  DisqualificationClear,
  DisqualificationConfirm,
  DisqualificationRead,
  DisqualificationRelease,
  LicenseActionReport,
  Reinstated,
  SafetyTicketsListConvictionNoticesParams,
  SafetyTicketsListDisqualificationsParams,
} from "@/shared/api/generated/models";
import {
  safetyTicketsClearDisqualification,
  safetyTicketsConfirmDisqualification,
  safetyTicketsDisqualificationReinstated,
  safetyTicketsGetConvictionNotice,
  safetyTicketsGetDisqualification,
  safetyTicketsLicenseReinstated,
  safetyTicketsListConvictionNotices,
  safetyTicketsListDisqualifications,
  safetyTicketsRecordDisqualification,
  safetyTicketsRecordLicenseAction,
  safetyTicketsRecordPaperNotice,
  safetyTicketsReleaseDisqualificationHold,
} from "@/shared/api/generated/safety-tickets/safety-tickets";
import { httpStatusOf, logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { licenseHoldKeys } from "../api/query-keys";

// ── reads ────────────────────────────────────────────────────────────────────

/** `GET /safety/conviction-notices` (a plain array, newest first). */
export function useConvictionNotices(params: SafetyTicketsListConvictionNoticesParams) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  return useQuery({
    queryKey: licenseHoldKeys.noticeList(scopeKey, params),
    queryFn: () => safetyTicketsListConvictionNotices(params),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /safety/conviction-notices/{uuid}` — the open notice. */
export function useConvictionNotice(noticeUuid: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  return useQuery({
    queryKey: licenseHoldKeys.notice(scopeKey, noticeUuid ?? ""),
    queryFn: () => safetyTicketsGetConvictionNotice(noticeUuid ?? ""),
    enabled: Boolean(scopeKey) && Boolean(noticeUuid) && canRead,
  });
}

/** `GET /safety/cdl-disqualifications` (a plain array). */
export function useDisqualifications(params: SafetyTicketsListDisqualificationsParams) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  return useQuery({
    queryKey: licenseHoldKeys.disqualificationList(scopeKey, params),
    queryFn: () => safetyTicketsListDisqualifications(params),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /safety/cdl-disqualifications/{uuid}` — the open disqualification. */
export function useDisqualification(disqualificationUuid: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  return useQuery({
    queryKey: licenseHoldKeys.disqualification(scopeKey, disqualificationUuid ?? ""),
    queryFn: () => safetyTicketsGetDisqualification(disqualificationUuid ?? ""),
    enabled: Boolean(scopeKey) && Boolean(disqualificationUuid) && canRead,
  });
}

// ── writes ───────────────────────────────────────────────────────────────────

/**
 * Everything a hold write moves: both tabs and the open record (one root),
 * the compliance board (its `cdl_disqualification` / `license_action_hold` /
 * `conviction_notice` items) and the Safety tab badges.
 */
const useInvalidateHoldViews = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: licenseHoldKeys.root(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "compliance") }),
      queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) }),
    ]);
};

/**
 * Shared mutation wiring: the answer is written into the record's cache, the
 * views refetch, a success toast names what happened. A refusal toasts the
 * backend's sentence (the form also puts it under its field); a 409 also
 * refetches — the record may have moved meanwhile.
 */
function useHoldMutation<TInput, TResult extends { uuid: string }>({
  key,
  run,
  detailKey,
  success,
  failure,
}: {
  key: readonly unknown[];
  run: (input: TInput) => Promise<TResult>;
  detailKey: (uuid: string) => readonly unknown[];
  success: string;
  failure: string;
}) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateHoldViews();
  return useMutation({
    mutationKey: ["safety-license-holds", ...key],
    mutationFn: run,
    onSuccess: (record) => {
      queryClient.setQueryData(detailKey(record.uuid), record);
      showSuccessToast(success);
      return invalidate();
    },
    onError: (error) => {
      if (httpStatusOf(error) === 409) void invalidate().catch(logger.captureException);
      showApiErrorToast(error, failure);
    },
  });
}

/** `POST /conviction-notices/{uuid}/paper` — the driver signed on paper. */
export function useRecordPaperNotice(noticeUuid: string) {
  const scopeKey = useScopeKey();
  return useHoldMutation<ConvictionNoticePaper, ConvictionNoticeRead>({
    key: ["paper", noticeUuid],
    run: (body) => safetyTicketsRecordPaperNotice(noticeUuid, body),
    detailKey: (uuid) => licenseHoldKeys.notice(scopeKey, uuid),
    success: "Paper notice recorded",
    failure: "Couldn't record the paper notice",
  });
}

/** `POST /conviction-notices/{uuid}/reinstated` — proof ends the license-action hold. */
export function useNoticeReinstated(noticeUuid: string) {
  const scopeKey = useScopeKey();
  return useHoldMutation<Reinstated, ConvictionNoticeRead>({
    key: ["notice-reinstated", noticeUuid],
    run: (body) => safetyTicketsLicenseReinstated(noticeUuid, body),
    detailKey: (uuid) => licenseHoldKeys.notice(scopeKey, uuid),
    success: "License recorded valid again",
    failure: "Couldn't record the reinstatement",
  });
}

/** `POST /safety/drivers/{driver_uuid}/license-actions` (201). */
export function useRecordLicenseAction() {
  const scopeKey = useScopeKey();
  return useHoldMutation<{ driverUuid: string; body: LicenseActionReport }, ConvictionNoticeRead>({
    key: ["license-action"],
    run: ({ driverUuid, body }) => safetyTicketsRecordLicenseAction(driverUuid, body),
    detailKey: (uuid) => licenseHoldKeys.notice(scopeKey, uuid),
    success: "License action recorded — dispatch is held",
    failure: "Couldn't record the license action",
  });
}

/** `POST /cdl-disqualifications/{uuid}/confirm` — the state's decision on a likely row. */
export function useConfirmDisqualification(disqualificationUuid: string) {
  const scopeKey = useScopeKey();
  return useHoldMutation<DisqualificationConfirm, DisqualificationRead>({
    key: ["confirm", disqualificationUuid],
    run: (body) => safetyTicketsConfirmDisqualification(disqualificationUuid, body),
    detailKey: (uuid) => licenseHoldKeys.disqualification(scopeKey, uuid),
    success: "State's decision recorded",
    failure: "Couldn't record the state's decision",
  });
}

/** `POST /cdl-disqualifications/{uuid}/clear` — a likely row that doesn't stand. */
export function useClearDisqualification(disqualificationUuid: string) {
  const scopeKey = useScopeKey();
  return useHoldMutation<DisqualificationClear, DisqualificationRead>({
    key: ["clear", disqualificationUuid],
    run: (body) => safetyTicketsClearDisqualification(disqualificationUuid, body),
    detailKey: (uuid) => licenseHoldKeys.disqualification(scopeKey, uuid),
    success: "Disqualification cleared",
    failure: "Couldn't clear the disqualification",
  });
}

/**
 * `POST /cdl-disqualifications/{uuid}/release-hold` — a person reviewed a
 * likely row and lets dispatch go on, with a reason. The row stays likely for
 * the MVR or the state's notice to confirm or clear.
 */
export function useReleaseDisqualificationHold(disqualificationUuid: string) {
  const scopeKey = useScopeKey();
  return useHoldMutation<DisqualificationRelease, DisqualificationRead>({
    key: ["release-hold", disqualificationUuid],
    run: (body) => safetyTicketsReleaseDisqualificationHold(disqualificationUuid, body),
    detailKey: (uuid) => licenseHoldKeys.disqualification(scopeKey, uuid),
    success: "Hold released — the disqualification stays likely until the MVR is in",
    failure: "Couldn't release the hold",
  });
}

/** `POST /cdl-disqualifications/{uuid}/reinstated` — served, proof attached. */
export function useDisqualificationReinstated(disqualificationUuid: string) {
  const scopeKey = useScopeKey();
  return useHoldMutation<Reinstated, DisqualificationRead>({
    key: ["disqualification-reinstated", disqualificationUuid],
    run: (body) => safetyTicketsDisqualificationReinstated(disqualificationUuid, body),
    detailKey: (uuid) => licenseHoldKeys.disqualification(scopeKey, uuid),
    success: "Proof of reinstatement attached",
    failure: "Couldn't attach the proof",
  });
}

/** `POST /safety/drivers/{driver_uuid}/cdl-disqualifications` (201) — no likely row existed. */
export function useRecordDisqualification() {
  const scopeKey = useScopeKey();
  return useHoldMutation<
    { driverUuid: string; body: DisqualificationConfirm },
    DisqualificationRead
  >({
    key: ["record-disqualification"],
    run: ({ driverUuid, body }) => safetyTicketsRecordDisqualification(driverUuid, body),
    detailKey: (uuid) => licenseHoldKeys.disqualification(scopeKey, uuid),
    success: "Disqualification recorded — dispatch is held for its dates",
    failure: "Couldn't record the disqualification",
  });
}
