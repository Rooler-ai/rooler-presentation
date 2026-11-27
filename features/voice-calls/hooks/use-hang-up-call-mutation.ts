"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceCallsApi } from "../api/requests";
import { voiceCallsKeys } from "../api/query-keys";

/**
 * Hang up an in-flight call. Invalidates the list and the specific call detail
 * so status/summary/duration refresh from the server.
 */
export function useHangUpCallMutation() {
  const scopeKey = useScopeKey();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) => voiceCallsApi.hangUp(uuid),
    onSuccess: (_data, uuid) => {
      qc.invalidateQueries({ queryKey: voiceCallsKeys.all(scopeKey) });
      qc.invalidateQueries({ queryKey: voiceCallsKeys.detail(scopeKey, uuid) });
    },
  });
}
