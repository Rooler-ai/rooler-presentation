import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import type { DeepConversationCreate, DeepConversationUpdate } from "../model/types";

export function useCreateDeepConversationMutation() {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (data: DeepConversationCreate = {}) =>
      deepAgentApi.createConversation(data, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: deepAgentKeys.lists(scopeKey) });
    },
  });
}

export function useUpdateDeepConversationMutation() {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: DeepConversationUpdate }) =>
      deepAgentApi.updateConversation(uuid, data, requestOptions),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(deepAgentKeys.detail(scopeKey, variables.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: deepAgentKeys.lists(scopeKey) });
    },
  });
}

export function useDeleteDeepConversationMutation() {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (uuid: string) => deepAgentApi.deleteConversation(uuid, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: deepAgentKeys.lists(scopeKey) });
    },
  });
}
