import { useMutation } from "@tanstack/react-query";

import {
  claimsAddClaimParty,
  claimsAddClaimActivity,
  claimsClaimAiSummary,
  claimsDraftClaimLetter,
} from "@/shared/api/generated/claims/claims";
import type {
  ActivityCreate,
  AppSafetyClaimsSchemasDetailsPartyCreate as PartyCreate,
  ClaimDetailRead,
  LetterDraftIn,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";

import { useBackToDrivingQuery } from "./use-claim-main-queries";
import { useClaimMutation, useClaimRefresh } from "./use-claim-mutation";

/**
 * "Write it now" on an empty "What happened" (`POST /claims/{uuid}/summary`).
 * The backend writes the text synchronously and stores it on the claim, so
 * the claim is re-read once it answers. 503 when AI isn't set up.
 */
export const useWriteWhatHappened = (claimUuid: string) => {
  const refresh = useClaimRefresh(claimUuid);
  return useMutation({
    mutationFn: () => claimsClaimAiSummary(claimUuid),
    onSuccess: () => refresh(),
  });
};

/** `POST /claims/{uuid}/letters`: draft a letter of a kind (a decision letter takes `decision`). */
export const useDraftClaimLetter = (claimUuid: string) =>
  useClaimMutation(claimUuid, (body: LetterDraftIn) => claimsDraftClaimLetter(claimUuid, body));

/**
 * Log a call or an email with someone the claim names but hasn't added as a
 * party yet (its driver or claimant): add them as a party first —
 * `with_party_uuid` must be a party — then log the entry with their uuid.
 */
export const useAddClaimActivity = (claimUuid: string) => {
  const refresh = useClaimRefresh(claimUuid);
  return useClaimMutation(
    claimUuid,
    async ({ body, newParty }: { body: ActivityCreate; newParty?: PartyCreate | null }) => {
      if (!newParty) return claimsAddClaimActivity(claimUuid, body);
      const party = await claimsAddClaimParty(claimUuid, newParty);
      try {
        return await claimsAddClaimActivity(claimUuid, { ...body, with_party_uuid: party.uuid });
      } catch (error) {
        // The party is in: re-read the claim so a retry picks it instead of adding them twice.
        void refresh().catch(logger.captureException);
        throw error;
      }
    },
  );
};

/**
 * Whether this viewer sees a driver injury's medical rows, as the backend
 * decides it (`claim:medical_read`, the claim owner or the incident file's
 * owner — the client can't tell the last one): `GET …/injury/back-to-driving`
 * carries `work_status` (even `null`) exactly for them. `null` while it loads
 * or on another kind of claim.
 */
export const useCanSeeMedical = (claim: Pick<ClaimDetailRead, "uuid" | "claim_type">) => {
  const injury = claim.claim_type === "driver_injury";
  const card = useBackToDrivingQuery(claim.uuid, injury);
  if (!injury || !card.data) return null;
  return "work_status" in card.data;
};
