"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  TenderAcceptRequest,
  TenderCounterRequest,
  TenderDeclineRequest,
} from "@/shared/api/generated/models";

import { ediTendersApi } from "../api/tenders";
import { ediTendersKeys } from "../api/query-keys";

const useInvalidateEdiTenders = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: ediTendersKeys.all(scopeKey) });
};

/** Creates the Load, queues the 990 'A'. Refuses anything not `pending`. */
export function useAcceptEdiTenderMutation() {
  const invalidate = useInvalidateEdiTenders();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TenderAcceptRequest }) =>
      ediTendersApi.acceptEdiTender(uuid, data),
    onSuccess: invalidate,
  });
}

/** No Load is created or touched. Queues the 990 'D'. */
export function useDeclineEdiTenderMutation() {
  const invalidate = useInvalidateEdiTenders();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TenderDeclineRequest }) =>
      ediTendersApi.declineEdiTender(uuid, data),
    onSuccess: invalidate,
  });
}

/** Tender stays live — the partner may answer with a fresh 204. Queues the 990 'C'. */
export function useCounterEdiTenderMutation() {
  const invalidate = useInvalidateEdiTenders();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TenderCounterRequest }) =>
      ediTendersApi.counterEdiTender(uuid, data),
    onSuccess: invalidate,
  });
}
