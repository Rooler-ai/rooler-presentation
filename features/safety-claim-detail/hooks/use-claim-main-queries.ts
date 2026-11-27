import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  claimsGetBackToDriving,
  claimsGetClaimOverview,
  claimsPutInjuryAbility,
  claimsRecordInjuryMedicalCertificate,
} from "@/shared/api/generated/claims/claims";
import { safetyPayDecisionsIncidentDriverShare } from "@/shared/api/generated/safety-pay-decisions/safety-pay-decisions";
import type {
  BackToDrivingRead,
  BodyClaimsRecordInjuryMedicalCertificate,
  InjuryCertificateResult,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { claimDetailKeys } from "../api/query-keys";
import { useClaimRefresh } from "./use-claim-mutation";

/**
 * `GET /claims/{uuid}/overview` (`ClaimOverviewRead`): the Main tab's blocks
 * the detail doesn't carry — fault and coverage's lines, the backend's
 * deadline rows (suit deadline, OSHA, light duty) and back to driving. Under
 * the detail's key, so every claim write's area refresh reaches it.
 */
export const useClaimOverviewQuery = (claimUuid: string) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.overview(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsGetClaimOverview(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead,
  });
};

/** `GET /claims/{uuid}/injury/back-to-driving` — a driver injury's "Back to driving" card. */
export const useBackToDrivingQuery = (claimUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.backToDriving(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsGetBackToDriving(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead && enabled,
  });
};

/**
 * `PUT /claims/{uuid}/injury/ability` — yes / no, or null to change the
 * answer. The answer comes back as the card; the claim, its tasks and the
 * close check move with it.
 */
export const usePutInjuryAbility = (claimUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const refresh = useClaimRefresh(claimUuid);
  return useMutation({
    mutationFn: (value: boolean | null) =>
      claimsPutInjuryAbility(claimUuid, { ability_affected: value }),
    onSuccess: (card: BackToDrivingRead) => {
      queryClient.setQueryData(claimDetailKeys.backToDriving(scopeKey, claimUuid), card);
      return refresh();
    },
  });
};

/**
 * "Record the new certificate" — `POST …/injury/medical-certificate`
 * (handoff 37): files the certificate in the driver's file, accepts it and
 * clears the post-injury dispatch block. The answer carries the new Back to
 * driving card; the claim is re-read so the certificate task shows done.
 */
export const useRecordMedicalCertificate = (claimUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const refresh = useClaimRefresh(claimUuid);
  return useMutation({
    mutationFn: (body: BodyClaimsRecordInjuryMedicalCertificate) =>
      claimsRecordInjuryMedicalCertificate(claimUuid, body),
    onSuccess: (result: InjuryCertificateResult) => {
      queryClient.setQueryData(
        claimDetailKeys.backToDriving(scopeKey, claimUuid),
        result.back_to_driving,
      );
      return refresh();
    },
  });
};

/**
 * The claim's incident file's driver share (`pay_decision:read`), on the
 * file page's key — the same read the incident file page shows.
 */
export const useClaimFileDriverShareQuery = (fileUuid: string | null) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useQuery({
    queryKey: claimDetailKeys.fileDriverShare(scopeKey, fileUuid ?? ""),
    queryFn: ({ signal }) => safetyPayDecisionsIncidentDriverShare(fileUuid!, { signal }),
    enabled: Boolean(scopeKey && fileUuid) && canRead,
  });
};

/** How often, and how many times at most, a pending "What happened" is re-read. */
const PENDING_POLL_MS = 5_000;
const PENDING_POLL_LIMIT = 24;

/**
 * While Rooler is rewriting "What happened" (`pending`, about 30 seconds after
 * the last change) re-read the claim itself every few seconds — only its
 * exact key, not the tasks and activity under it — and stop once the text is
 * stored or after two minutes.
 */
export const useRefetchWhileWriting = (claimUuid: string, pending: boolean) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  useEffect(() => {
    if (!pending) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      if (ticks > PENDING_POLL_LIMIT) {
        window.clearInterval(timer);
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: claimDetailKeys.detail(scopeKey, claimUuid),
        exact: true,
      });
    }, PENDING_POLL_MS);
    return () => window.clearInterval(timer);
  }, [pending, queryClient, scopeKey, claimUuid]);
};
