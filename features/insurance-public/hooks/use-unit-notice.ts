"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  AppFleetInsuranceSchemasNoticesPublicDecisionIn,
  PublicUnitNotice,
} from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";

import { insurancePublicApi } from "../api/requests";
import { insurancePublicKeys } from "../api/query-keys";
import { unitNoticeErrorKind } from "../lib/unit-notice";

/**
 * The notice behind the agent's link. Every read is recorded and rate limited
 * (10 per token, 30 per IP per minute), so it runs once per page open — never
 * on focus, reconnect or remount; only "Try again" and a 404 / 409 / 410 on
 * the answer reread it.
 */
export function useUnitNoticeQuery(token: string) {
  return useQuery({
    queryKey: insurancePublicKeys.unitNotice(token),
    queryFn: () => insurancePublicApi.open(token),
    enabled: Boolean(token),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    // No automatic retry (shared/api/retry.ts retries 5xx / network): each
    // attempt spends the token's rate limit. The agent retries by hand.
    retry: false,
  });
}

/**
 * 404 / 410: the link went away; 409: the notice moved (answered differently,
 * cancelled) — reread it, so the page shows the link error or the outcome.
 */
const REREAD_KINDS = new Set(["not-found", "gone", "conflict"]);

/** Failures the form answers itself, in words under the button; the rest toast. */
const INLINE_KINDS = new Set(["not-found", "gone", "conflict", "invalid", "rate-limited"]);
export const isInlineDecisionError = (error: unknown) =>
  INLINE_KINDS.has(unitNoticeErrorKind(error));

/**
 * Send the agent's answer; the response is the updated notice, written to the
 * cache so the page flips to the outcome. `onDecided` runs before that flip
 * (the form unmounts with it, so a per-call callback could be skipped).
 */
export function useDecideUnitNoticeMutation(
  token: string,
  onDecided?: (body: AppFleetInsuranceSchemasNoticesPublicDecisionIn) => void,
) {
  const queryClient = useQueryClient();
  const key = insurancePublicKeys.unitNotice(token);

  return useMutation({
    mutationKey: [...insurancePublicKeys.all, "unit-notice", "decision"],
    mutationFn: (body: AppFleetInsuranceSchemasNoticesPublicDecisionIn) =>
      insurancePublicApi.decide(token, body),
    onSuccess: (notice, body) => {
      onDecided?.(body);
      queryClient.setQueryData<PublicUnitNotice>(key, notice);
    },
    onError: (error) => {
      if (REREAD_KINDS.has(unitNoticeErrorKind(error))) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      if (!isInlineDecisionError(error)) {
        showApiErrorToast(error, "Could not send your answer. Try again.");
      }
    },
  });
}
