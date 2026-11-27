"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { httpStatusOf } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { insuranceNoticeApi, insuranceNoticeKeys } from "../api/insurance-notice";
import type { InsuranceDecisionBody, InsuranceNotice } from "../model/insurance-notice";

/**
 * The notice behind a link token. 404 = unknown link, 410 = expired or replaced.
 * Every read is recorded as an open and the decision answers the whole notice,
 * so it never refetches on its own.
 */
export function useInsuranceNoticeQuery(token: string) {
  return useQuery({
    queryKey: insuranceNoticeKeys.notice(token),
    queryFn: () => insuranceNoticeApi.open(token),
    enabled: Boolean(token),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** 404 / 410: the link went away; 409: the notice moved (decided, cancelled) — reread it. */
const LINK_STATE_STATUSES = new Set([404, 409, 410]);

/**
 * Statuses the page answers itself (409 / 422 inline with the backend's
 * sentence, 404 / 410 with the link-error card after the reread); the rest toast.
 */
const QUIET_STATUSES = new Set([404, 409, 410, 422]);
export const isInlineDecisionError = (error: unknown) =>
  QUIET_STATUSES.has(httpStatusOf(error) ?? 0);

/**
 * Approve or decline the driver; the page then shows the outcome. `onDecided`
 * gets what was sent before the cache flips the page (the form unmounts with
 * it, so a per-call callback could be skipped): the response has no reason.
 */
export function useDecideInsuranceNoticeMutation(
  token: string,
  onDecided?: (body: InsuranceDecisionBody) => void,
) {
  const queryClient = useQueryClient();
  const key = insuranceNoticeKeys.notice(token);

  return useMutation({
    mutationKey: ["hiring-public", "insurance-notice", "decision"],
    mutationFn: (body: InsuranceDecisionBody) => insuranceNoticeApi.decide(token, body),
    onSuccess: (notice, body) => {
      onDecided?.(body);
      queryClient.setQueryData<InsuranceNotice>(key, notice);
    },
    onError: (error) => {
      if (LINK_STATE_STATUSES.has(httpStatusOf(error) ?? 0)) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      if (!isInlineDecisionError(error)) {
        showApiErrorToast(error, "Could not send your decision.");
      }
    },
  });
}
