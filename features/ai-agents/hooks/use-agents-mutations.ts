import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { aiAgentsApi } from "../api/ai-agents";
import { aiAgentsKeys } from "../api/query-keys";
import type { AgentCreate, AgentUpdate } from "../model/types";

export function useCreateAgentMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (data: AgentCreate) => aiAgentsApi.create(data),
    onSuccess: (created) => {
      queryClient.setQueryData(aiAgentsKeys.detail(scopeKey, created.uuid), created);
      void queryClient.invalidateQueries({ queryKey: aiAgentsKeys.lists(scopeKey) });
    },
  });
}

/** Send only the changed fields. */
export function useUpdateAgentMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: AgentUpdate }) =>
      aiAgentsApi.update(uuid, data),
    onSuccess: (updated) => {
      queryClient.setQueryData(aiAgentsKeys.detail(scopeKey, updated.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: aiAgentsKeys.lists(scopeKey) });
    },
  });
}

export function useDeleteAgentMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (uuid: string) => aiAgentsApi.remove(uuid),
    onSuccess: (_void, uuid) => {
      queryClient.removeQueries({ queryKey: aiAgentsKeys.detail(scopeKey, uuid) });
      void queryClient.invalidateQueries({ queryKey: aiAgentsKeys.lists(scopeKey) });
    },
  });
}

/** "Generate agent": a draft from a description — not saved. `502` = the model failed. */
export function useGenerateAgentMutation() {
  return useMutation({ mutationFn: (description: string) => aiAgentsApi.generate(description) });
}

export function useClearAgentMemoriesMutation(uuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: () => aiAgentsApi.clearMemories(uuid),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: aiAgentsKeys.memories(scopeKey, uuid) }),
  });
}

export function useDeleteAgentMemoryMutation(uuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (memoryId: string) => aiAgentsApi.deleteMemory(uuid, memoryId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: aiAgentsKeys.memories(scopeKey, uuid) }),
  });
}
