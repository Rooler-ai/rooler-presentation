import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";

/** Every open pending (HITL approval) action for one conversation — there can be more than one at once. */
export function useDeepPendingQuery(conversationUuid: string | null) {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.pending(scopeKey, conversationUuid ?? ""),
    queryFn: () => deepAgentApi.getPendings(conversationUuid as string, requestOptions),
    enabled: canUse && Boolean(scopeKey) && Boolean(conversationUuid),
  });
}
