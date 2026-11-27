import { useInfiniteQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";

/**
 * `/messages/history` is cursor-based (`before`/`after` are message uuids,
 * oldest-first) — NOT the `has_next`/`pages`/`total` envelope
 * `useInfiniteListQuery` assumes, so this is a bespoke `useInfiniteQuery`
 * rather than that shared helper. Only `before` (scroll up → older) is wired
 * for pagination; `after` exists server-side for polling but realtime
 * (`useDeepAgentRealtime`) already covers new messages, so there's no
 * `getNextPageParam` consumer yet — it returns `undefined` (no next page).
 */
type HistoryPageParam = { before?: string } | undefined;

export function useDeepMessagesHistoryQuery(conversationUuid: string | null, leaf?: string | null) {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useInfiniteQuery({
    queryKey: deepAgentKeys.history(scopeKey, conversationUuid ?? "", leaf),
    queryFn: ({ pageParam }: { pageParam: HistoryPageParam }) =>
      deepAgentApi.listMessageHistory(
        conversationUuid as string,
        {
          leaf: leaf ?? undefined,
          before: pageParam?.before,
          limit: 50,
        },
        requestOptions,
      ),
    initialPageParam: undefined as HistoryPageParam,
    getNextPageParam: () => undefined,
    getPreviousPageParam: (firstPage) =>
      firstPage.meta.has_more && firstPage.meta.oldest
        ? { before: firstPage.meta.oldest }
        : undefined,
    enabled: canUse && Boolean(scopeKey) && Boolean(conversationUuid),
  });
}
