import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";

/** Every currently-active run for one conversation — a conversation may have more than one. */
export function useDeepActiveRunsQuery(conversationUuid: string | null) {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.runs(scopeKey, conversationUuid ?? ""),
    queryFn: () => deepAgentApi.listActiveRuns(conversationUuid as string, requestOptions),
    enabled: canUse && Boolean(scopeKey) && Boolean(conversationUuid),
  });
}
