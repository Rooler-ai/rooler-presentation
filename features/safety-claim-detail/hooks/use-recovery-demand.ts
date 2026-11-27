import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  claimsAcceptRecoveryOffer,
  claimsAddClaimRecoveryItem,
  claimsDeleteClaimRecoveryItem,
  claimsEditClaimRecoveryItem,
  claimsGetLostLoadSuggestion,
  claimsGetRecoveryDemand,
  claimsGetRecoveryDemandLetter,
  claimsRecordRecoveryResponse,
  claimsSendRecoveryDemand,
} from "@/shared/api/generated/claims/claims";
import type {
  DemandSendIn,
  RecoveryDemandRead,
  RecoveryItemCreate,
  RecoveryResponseIn,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { claimDetailKeys } from "../api/query-keys";
import { useClaimMutation, useClaimRefresh } from "./use-claim-mutation";

/** The Recovery demand card (`GET …/recovery-demand`); idle on a claim we aren't recovering on. */
export const useRecoveryDemandQuery = (claimUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: claimDetailKeys.recoveryDemand(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsGetRecoveryDemand(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead && enabled,
  });
};

/** The demand letter as sent (`version`) or the update's draft (`"draft"`); untyped by the backend. */
export interface DemandLetterView {
  title?: string | null;
  status?: string | null;
  recipient_name?: string | null;
  sent_at?: string | null;
  channel?: string | null;
  file?: { uuid?: string | null; name?: string | null } | null;
  body?: Record<string, unknown> | null;
}

export const useRecoveryLetterQuery = (
  claimUuid: string,
  version: number | "draft",
  enabled: boolean,
) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: claimDetailKeys.recoveryLetter(scopeKey, claimUuid, version),
    queryFn: async ({ signal }) =>
      (await claimsGetRecoveryDemandLetter(
        claimUuid,
        version === "draft" ? undefined : { version },
        { signal },
      )) as DemandLetterView,
    enabled: Boolean(scopeKey && claimUuid) && enabled,
    retry: false,
  });
};

/** Suggested figures for a lost load once one is picked. */
export const useLostLoadSuggestionQuery = (claimUuid: string, loadUuid: string) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: claimDetailKeys.lostLoadSuggestion(scopeKey, claimUuid, loadUuid),
    queryFn: ({ signal }) =>
      claimsGetLostLoadSuggestion(claimUuid, { load_uuid: loadUuid }, { signal }),
    enabled: Boolean(scopeKey && claimUuid && loadUuid),
    retry: false,
  });
};

/** Add (no `itemUuid`) or correct a demand item; returns `ClaimDetailRead`. */
export const useSaveRecoveryItem = (claimUuid: string) =>
  useClaimMutation(
    claimUuid,
    ({ itemUuid, body }: { itemUuid: string | null; body: RecoveryItemCreate }) =>
      itemUuid
        ? claimsEditClaimRecoveryItem(claimUuid, itemUuid, body)
        : claimsAddClaimRecoveryItem(claimUuid, body),
    { toDetail: (detail) => detail },
  );

/** Remove an item not sent yet. */
export const useRemoveRecoveryItem = (claimUuid: string) =>
  useClaimMutation(
    claimUuid,
    (itemUuid: string) => claimsDeleteClaimRecoveryItem(claimUuid, itemUuid),
    { toDetail: (detail) => detail },
  );

/**
 * A write that answers with the demand itself: it goes straight into the
 * card's cache, then the claim (money cards, tasks, activity) is refetched.
 */
const useDemandWrite = <TVars, TResult>(
  claimUuid: string,
  mutationFn: (vars: TVars) => Promise<TResult>,
  toDemand: (result: TResult) => RecoveryDemandRead,
) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const refresh = useClaimRefresh(claimUuid);
  return useMutation({
    mutationFn,
    onSuccess: async (result) => {
      queryClient.setQueryData(
        claimDetailKeys.recoveryDemand(scopeKey, claimUuid),
        toDemand(result),
      );
      await refresh(null);
    },
  });
};

/** Send the demand, or the update (`{toast, demand}`). */
export const useSendRecoveryDemand = (claimUuid: string) =>
  useDemandWrite(
    claimUuid,
    (body: DemandSendIn) => claimsSendRecoveryDemand(claimUuid, body),
    (result) => result.demand,
  );

/** Record their answer: a payment, an offer, a denial or a request for documents. */
export const useRecordRecoveryResponse = (claimUuid: string) =>
  useDemandWrite(
    claimUuid,
    (body: RecoveryResponseIn) => claimsRecordRecoveryResponse(claimUuid, body),
    (demand) => demand,
  );

/** Accept the offer. */
export const useAcceptRecoveryOffer = (claimUuid: string) =>
  useDemandWrite(
    claimUuid,
    (responseUuid: string) => claimsAcceptRecoveryOffer(claimUuid, responseUuid),
    (demand) => demand,
  );
