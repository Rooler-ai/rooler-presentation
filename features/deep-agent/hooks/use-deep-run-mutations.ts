import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";

/**
 * Cancel one SPECIFIC in-flight run — explicit, unlike the chat agent's
 * implicit "cancel the active run" (a deep-agent conversation can have more
 * than one run active at once).
 */
export function useCancelDeepRunMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (runUuid: string) =>
      deepAgentApi.cancelRun(conversationUuid, runUuid, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: deepAgentKeys.runs(scopeKey, conversationUuid),
      });
    },
  });
}
