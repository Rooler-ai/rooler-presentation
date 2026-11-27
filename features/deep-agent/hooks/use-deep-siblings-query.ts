import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";

/**
 * Every version at one fork point, oldest-first — the "1 of N" branch
 * switcher. Gate `enabled` on `message.sibling_count > 1` (see
 * `DeepMessageRead`) — that
 * field is already in the `/messages/history` payload, so the overwhelming
 * majority of messages (never edited/regenerated) skip this call entirely.
 * Only call it unconditionally for a message you already know forked.
 */
export function useDeepSiblingsQuery(
  conversationUuid: string | null,
  messageUuid: string | null,
  enabled = true,
) {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.siblings(scopeKey, conversationUuid ?? "", messageUuid ?? ""),
    queryFn: () =>
      deepAgentApi.listSiblings(conversationUuid as string, messageUuid as string, requestOptions),
    enabled:
      enabled && canUse && Boolean(scopeKey) && Boolean(conversationUuid) && Boolean(messageUuid),
  });
}
