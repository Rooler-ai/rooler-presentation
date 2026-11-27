"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  EdiSetupRequestCreate,
  EdiSetupRequestStatusUpdate,
  EdiSetupRequestUpdate,
} from "@/shared/api/generated/models";

import { ediSetupRequestsApi } from "../api/setup-requests";
import { ediSetupRequestsKeys, ediStatusKeys } from "../api/query-keys";

const useInvalidateEdiSetupRequests = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ediSetupRequestsKeys.all(scopeKey) });
    // A create/cancel changes `open_request` on the status snapshot too.
    void queryClient.invalidateQueries({ queryKey: ediStatusKeys.all(scopeKey) });
  };
};

export function useCreateEdiSetupRequestMutation() {
  const invalidate = useInvalidateEdiSetupRequests();
  return useMutation({
    mutationFn: (data: EdiSetupRequestCreate) => ediSetupRequestsApi.createEdiSetupRequest(data),
    onSuccess: invalidate,
  });
}

export function useUpdateEdiSetupRequestMutation() {
  const invalidate = useInvalidateEdiSetupRequests();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: EdiSetupRequestUpdate }) =>
      ediSetupRequestsApi.updateEdiSetupRequest(uuid, data),
    onSuccess: invalidate,
  });
}

/** Withdraw an open request. */
export function useCancelEdiSetupRequestMutation() {
  const invalidate = useInvalidateEdiSetupRequests();
  return useMutation({
    mutationFn: (uuid: string) => ediSetupRequestsApi.cancelEdiSetupRequest(uuid),
    onSuccess: invalidate,
  });
}

/** Staff-side ladder transition. */
export function useSetEdiSetupRequestStatusMutation() {
  const invalidate = useInvalidateEdiSetupRequests();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: EdiSetupRequestStatusUpdate }) =>
      ediSetupRequestsApi.setEdiSetupRequestStatus(uuid, data),
    onSuccess: invalidate,
  });
}
