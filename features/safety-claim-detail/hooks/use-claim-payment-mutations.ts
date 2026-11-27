"use client";

import {
  claimsAddClaimPayment,
  claimsDeleteClaimPayment,
  claimsEditClaimPayment,
} from "@/shared/api/generated/claims/claims";
import type { ClaimPaymentCreate, ClaimPaymentRead } from "@/shared/api/generated/models";

import { useClaimMutation } from "./use-claim-mutation";

/**
 * A claim's payment writes. Each returns `ClaimDetailRead`: it goes in the
 * cache, and the rest of the claim — its activity (the "Payment edited /
 * removed" line), tasks, the list — refreshes (`useClaimMutation`).
 */

/** Record a payment, or with `payment` edit it (`PATCH …/payments/{uuid}`). */
export const useSaveClaimPayment = (claimUuid: string, payment: ClaimPaymentRead | null) =>
  useClaimMutation(
    claimUuid,
    (body: ClaimPaymentCreate) =>
      payment
        ? claimsEditClaimPayment(claimUuid, payment.uuid, body)
        : claimsAddClaimPayment(claimUuid, body),
    { toDetail: (detail) => detail },
  );

/** `DELETE …/payments/{uuid}` (409 while the incident file is on legal hold). */
export const useDeleteClaimPayment = (claimUuid: string) =>
  useClaimMutation(
    claimUuid,
    (paymentUuid: string) => claimsDeleteClaimPayment(claimUuid, paymentUuid),
    { toDetail: (detail) => detail },
  );
