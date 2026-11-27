import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";

/** How many rows the new-thread screen lists; the badge counts them all. */
const ATTENTION_LIMIT = 20;

/**
 * The "Needs attention" feed (BAC-451): everything in the chat's companies
 * that wants a person to look at it, severity first — each item names its
 * company. Keyed by the chat's scope key, so a change of the pill re-keys and
 * refetches. Read when the new-thread screen opens and again on focus — there
 * is no realtime event for it, and a minute-old list is fine for an inbox. Off
 * without `ai:chat`, like the rest of the chat.
 */
export function useDeepAttentionQuery() {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.attention(scopeKey),
    queryFn: () => deepAgentApi.listAttention(ATTENTION_LIMIT, requestOptions),
    enabled: canUse && Boolean(scopeKey),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}
