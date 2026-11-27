"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { hrHiringCdlVerificationGetCdlVerification } from "@/shared/api/generated/hr-hiring-cdl-verification/hr-hiring-cdl-verification";
import type { CdlVerificationRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/** The CDL verification board's cache key — the step's commands write their answer here. */
export const cdlVerificationKey = (scopeKey: QueryScope, candidateUuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "cdl-verification", candidateUuid);

/** How often the board is re-read while the photos are being read or matched. */
const CHECKING_POLL_MS = 5_000;
/**
 * When to stop waiting: a queued re-run runs in the API process, and a restart
 * loses it (docs/guides/hr/05 "Not built yet") — "Re-run check" starts over.
 */
const CHECKING_POLL_LIMIT_MS = 120_000;

/** Since when each open board has been "Checking" (by case uuid). */
const checkingSince = new Map<string, number>();

/** Start the wait over — a re-run was just queued, so "Checking" is fresh again. */
export const restartCdlCheckingWait = (candidateUuid: string) => {
  checkingSince.delete(candidateUuid);
};

/**
 * The CDL verification step's board (`GET /hr/hiring-cases/{uuid}/cdl-verification`
 * → `CdlVerificationRead`): state and chip, the comparison rows, blockers,
 * upload tiles, open photo requests and the override.
 *
 * There is no realtime feed on this page yet, so while the board is
 * "Checking" (an upload is still being read, or a re-run was queued) it is
 * re-read every few seconds; when the state or the match moves, the hiring
 * case is refetched too, since the step's status moved with it. Off without
 * `hiring_case:read`.
 */
export function useCandidateCdlVerificationQuery(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);
  const queryKey = cdlVerificationKey(scopeKey, candidateUuid);

  return useQuery({
    queryKey,
    queryFn: async () => {
      const previous = queryClient.getQueryData<CdlVerificationRead>(queryKey);
      const next = await hrHiringCdlVerificationGetCdlVerification(candidateUuid);
      if (
        previous &&
        (previous.state !== next.state || previous.match?.uuid !== next.match?.uuid)
      ) {
        void queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
        });
      }
      return next;
    },
    enabled: Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
    refetchInterval: (query) => {
      if (query.state.data?.state !== "checking") {
        checkingSince.delete(candidateUuid);
        return false;
      }
      const since = checkingSince.get(candidateUuid) ?? Date.now();
      checkingSince.set(candidateUuid, since);
      return Date.now() - since < CHECKING_POLL_LIMIT_MS ? CHECKING_POLL_MS : false;
    },
  });
}
