"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { behavioralScoreGetDriverBehavioralScore } from "@/shared/api/generated/behavioral-score/behavioral-score";
import {
  driverReviewsCreateDriverReview,
  driverReviewsListDriverReviews,
} from "@/shared/api/generated/driver-reviews/driver-reviews";
import type { DriverReviewCreate } from "@/shared/api/generated/models";
import { isNotFoundError } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import type { ScoreBreakdownView } from "@/shared/ui/score-breakdown";

import { driverBehavioralScoreKeys } from "../api/query-keys";
import { behavioralScoreView } from "../lib/behavioral-score-view";

/** Both permissions the behavioral route checks (`driver:read` + `driver_score:read`). */
export function useCanReadDriverBehavioralScore(): boolean {
  const canReadDriver = useCan(PERMISSIONS.DRIVER_READ);
  const canReadScores = useCan(PERMISSIONS.DRIVER_SCORE_READ);
  return canReadDriver && canReadScores;
}

/**
 * `GET /drivers/{uuid}/behavioral-score` — computed live. Off without a
 * driver or either permission (no pill part rather than a 403). A pool driver
 * answers 404 (4xx is never retried), read by `useDriverBehavioralScoreView` as
 * "no score", not as an error.
 */
export function useDriverBehavioralScoreQuery(driverUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadDriverBehavioralScore();
  return useQuery({
    queryKey: driverBehavioralScoreKeys.detail(scopeKey, driverUuid ?? ""),
    queryFn: () => behavioralScoreGetDriverBehavioralScore(driverUuid as string),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

export type DriverBehavioralScoreState =
  /** No permission, or no driver: nothing to show. */
  | { status: "hidden" }
  | { status: "loading" }
  /** A pool driver (404): behavioral scores belong to drivers at a company. */
  | { status: "not-applicable" }
  /** Another failure — the interceptor reported it; the part reads "Couldn't load". */
  | { status: "error" }
  | { status: "ready"; view: ScoreBreakdownView };

/** The behavioral score as the driver header draws it, with its state. */
export function useDriverBehavioralScoreView(
  driverUuid: string | null | undefined,
): DriverBehavioralScoreState {
  const canRead = useCanReadDriverBehavioralScore();
  const { data, error, isLoading } = useDriverBehavioralScoreQuery(driverUuid);
  const view = useMemo(() => (data ? behavioralScoreView(data) : null), [data]);
  if (!canRead || !driverUuid) return { status: "hidden" };
  if (view) return { status: "ready", view };
  if (isLoading) return { status: "loading" };
  if (error) return isNotFoundError(error) ? { status: "not-applicable" } : { status: "error" };
  return { status: "loading" };
}

/**
 * `GET /drivers/{uuid}/reviews` (newest first) — needs `driver_score:read`.
 * `enabled` lets the caller hold it until the driver is known to be at a
 * company: a pool driver's list answers 422.
 */
export function useDriverReviewsQuery(driverUuid: string | null | undefined, enabled = true) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DRIVER_SCORE_READ);
  return useQuery({
    queryKey: driverBehavioralScoreKeys.reviews(scopeKey, driverUuid ?? ""),
    queryFn: () => driverReviewsListDriverReviews(driverUuid as string),
    enabled: enabled && Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

/**
 * `POST /drivers/{uuid}/reviews` (`driver_review:write`). Reviews can't be
 * edited or deleted — the dialog confirms first. On success the driver's
 * reviews and behavioral score refetch ("easy to work with" reads them);
 * no realtime event covers either. The caller shows the 409.
 */
export function useCreateDriverReviewMutation(driverUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: DriverReviewCreate) => driverReviewsCreateDriverReview(driverUuid, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: driverBehavioralScoreKeys.reviews(scopeKey, driverUuid),
        }),
        queryClient.invalidateQueries({
          queryKey: driverBehavioralScoreKeys.detail(scopeKey, driverUuid),
        }),
      ]);
    },
  });
}
