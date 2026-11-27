"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";

import {
  hrContractRequestsApproveContractRequest,
  hrContractRequestsDeclineContractRequest,
} from "@/shared/api/generated/hr-contract-requests/hr-contract-requests";
import type { ContractRequestApprove, ContractRequestDecline } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";

import { contractRequestKeys } from "../api/query-keys";

/**
 * An approval changes other slices' data: the driver or owner contract (a new
 * end date, a new contract, a termination), the driver's own record (it reads
 * its active contract) and, for a driver's termination, the offboarding
 * processes. Features can't import each other, so these are those slices' key
 * roots (`features/hr-driver-contracts`, `features/hr-owner-contracts`,
 * `features/drivers`, `features/hr-offboarding`) — as the leave requests do.
 */
const APPROVAL_ROOTS = [
  ["accounting", "driver-contracts"],
  ["accounting", "owner-contracts"],
  ["drivers"],
  ["hr-offboarding"],
] as const;

/** Drops the requests caches — the list and the tab's badge. Also used after a 409. */
export function invalidateContractRequests(queryClient: QueryClient, scopeKey: ScopeKey | null) {
  void queryClient
    .invalidateQueries({ queryKey: contractRequestKeys.all(scopeKey) })
    .catch(logger.captureException);
}

export interface ApproveContractRequestVariables {
  uuid: string;
  data: ContractRequestApprove;
}

/** `POST …/contract-requests/{uuid}/approve` — approves and applies it in one step. */
export function useApproveContractRequestMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["hr-contract-requests", "approve"],
    mutationFn: ({ uuid, data }: ApproveContractRequestVariables) =>
      hrContractRequestsApproveContractRequest(uuid, data),
    onSuccess: () => {
      invalidateContractRequests(queryClient, scopeKey);
      for (const root of APPROVAL_ROOTS) {
        void queryClient
          // Same shape as `createQueryKeys(...).all(scopeKey)`.
          .invalidateQueries({ queryKey: [...root, scopeKey ?? "none"] })
          .catch(logger.captureException);
      }
    },
  });
}

export interface DeclineContractRequestVariables {
  uuid: string;
  data: ContractRequestDecline;
}

/** `POST …/contract-requests/{uuid}/decline` — changes nothing but the request. */
export function useDeclineContractRequestMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["hr-contract-requests", "decline"],
    mutationFn: ({ uuid, data }: DeclineContractRequestVariables) =>
      hrContractRequestsDeclineContractRequest(uuid, data),
    onSuccess: () => invalidateContractRequests(queryClient, scopeKey),
  });
}
