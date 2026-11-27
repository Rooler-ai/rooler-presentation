import type { QueryClient } from "@tanstack/react-query";

import type { MessageSecurity } from "@/shared/api/generated/models";
import type { QueryScope } from "@/shared/api/create-query-keys";

import { emailKeys } from "../api/query-keys";
import type { ListEmailMessagesResponse } from "../model/message-types";
import { patchMessageSecurity } from "./message-security";

/**
 * Writes `security` onto `messageId` in every cached thread-messages page of
 * the grant (the mail-security entity cannot reach this cache). A message not
 * in any cached page is left alone — `message_created` already refetches the
 * thread it lands in, and that read carries the field.
 */
export function applyMessageSecurityToCache(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  grantUuid: string,
  messageId: string,
  security: MessageSecurity | null,
): void {
  queryClient.setQueriesData<ListEmailMessagesResponse>(
    { queryKey: emailKeys.threadMessagesByGrant(scopeKey, grantUuid) },
    (page) => patchMessageSecurity(page, messageId, security),
  );
}
