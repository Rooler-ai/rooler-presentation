"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { compensationKeys } from "@/entities/compensations";
import { claimsCreate as createClaimCompensation } from "@/shared/api/generated/claims/claims";
import type { ClaimChargeCreate } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

/**
 * "Charge the driver" — `POST /claims/{uuid}/compensations` with the claim's
 * own body (`ClaimChargeCreate`, whose `financial_type_uuid` is optional,
 * handoff 46); the shared compensations hook types every source's body with
 * the type required. Refreshes the claim's compensations list like it does.
 */
export const useCreateClaimCharge = (claimUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (body: ClaimChargeCreate) => createClaimCompensation(claimUuid, body),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: compensationKeys.list(scopeKey, "claim", claimUuid),
      }),
  });
};
