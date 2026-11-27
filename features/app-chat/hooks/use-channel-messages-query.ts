"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { appChatApi } from "../api/requests";
import { appChatKeys } from "../api/query-keys";

const PAGE_LIMIT = 50;

/**
 * One channel's messages. The API returns newest first; the thread reverses
 * them so the newest sits at the bottom.
 *
 * Not polled: incoming messages arrive over the `chat:user-{uuid}` stream and
 * are inserted into this cache by `useAppChatRealtime`.
 */
export function useChannelMessagesQuery(channelUuid: string | null) {
  const scopeKey = useScopeKey();
  const params = { limit: PAGE_LIMIT };

  return useQuery({
    queryKey: appChatKeys.messages(scopeKey, channelUuid ?? "", params),
    queryFn: () => appChatApi.listMessages(channelUuid as string, params),
    enabled: Boolean(scopeKey && channelUuid),
    placeholderData: (previous) => previous,
  });
}
