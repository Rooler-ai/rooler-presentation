"use client";

import { useQuery } from "@tanstack/react-query";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { emailMessagesClient } from "../lib/email-messages-client";
import { emailKeys } from "../api/query-keys";

export function useEmailThreadMessagesQuery(opts: {
  grantUuid: string | undefined;
  threadId: string | undefined;
  enabled: boolean;
}) {
  const { grantUuid, threadId, enabled } = opts;
  const scopeKey = useScopeKey();
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);

  return useQuery({
    queryKey: emailKeys.threadMessages(scopeKey, grantUuid, threadId),
    enabled: Boolean(enabled && scopeKey && canReadEmail && grantUuid && threadId),
    queryFn: () =>
      emailMessagesClient.listMessages({
        grant_uuid: grantUuid!,
        filter: { thread_id: threadId! },
      }),
  });
}
