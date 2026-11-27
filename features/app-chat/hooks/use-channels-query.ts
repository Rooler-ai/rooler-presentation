"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { appChatApi } from "../api/requests";
import { appChatKeys } from "../api/query-keys";

const PAGE_LIMIT = 50;

/**
 * Channel rail. Each row already carries `unread_count` and `last_message`, so
 * the list renders without a second round-trip per channel.
 *
 * Not polled: `useAppChatRealtime` patches this cache from the
 * `chat:user-{uuid}` stream, and the provider refetches on reconnect.
 */
export function useChannelsQuery(search?: string) {
  const scopeKey = useScopeKey();
  const params = { search: search?.trim() || undefined, limit: PAGE_LIMIT };

  return useQuery({
    queryKey: appChatKeys.list(scopeKey, params),
    queryFn: () => appChatApi.listChannels(params),
    enabled: Boolean(scopeKey),
    placeholderData: (previous) => previous,
  });
}
