import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import type { DeepResumeRequest } from "../model/types";

/** Approve / reject / edit ONE paused (HITL) action, resuming its run. */
export function useResumeDeepPendingMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: ({ pendingUuid, data }: { pendingUuid: string; data: DeepResumeRequest }) =>
      deepAgentApi.resumePending(conversationUuid, pendingUuid, data, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: deepAgentKeys.pending(scopeKey, conversationUuid),
      });
    },
  });
}

/** Un-strand a pending action whose resume task died (`resolving` for 5+ minutes). */
export function useReleaseDeepPendingMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (pendingUuid: string) =>
      deepAgentApi.releasePending(conversationUuid, pendingUuid, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: deepAgentKeys.pending(scopeKey, conversationUuid),
      });
    },
  });
}
