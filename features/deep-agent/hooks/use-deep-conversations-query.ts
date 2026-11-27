import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import type { DeepAgentListConversationsParams } from "../model/types";

/** The person's conversations in the chat's scope — the list follows the pill, not the page. */
export function useDeepConversationsQuery(params: DeepAgentListConversationsParams = {}) {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.list(scopeKey, params),
    queryFn: () => deepAgentApi.listConversations(params, requestOptions),
    enabled: canUse && Boolean(scopeKey),
  });
}

export function useDeepConversationQuery(conversationUuid: string | null) {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.detail(scopeKey, conversationUuid ?? ""),
    queryFn: () => deepAgentApi.getConversation(conversationUuid as string, requestOptions),
    enabled: canUse && Boolean(scopeKey) && Boolean(conversationUuid),
  });
}
