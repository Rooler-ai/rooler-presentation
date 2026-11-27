"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { emailGrantKeys, useEmailThreadsStore } from "@/entities/email";
import { useScopeKey } from "@/shared/tenancy";
import { emailMessagesClient } from "../lib/email-messages-client";
import type { SendEmailMessageRequest } from "@/features/email/model/message-types";
import { emailKeys } from "../api/query-keys";

export function useSendEmailMessageMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: SendEmailMessageRequest) => emailMessagesClient.sendMessage(data),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: emailKeys.threadMessagesByGrant(scopeKey, variables.grant_uuid),
      });
      void queryClient.invalidateQueries({ queryKey: emailGrantKeys.root });
      // The thread list is a store, not a query — a sent email only shows up
      // once that grant is refetched.
      useEmailThreadsStore.getState().invalidateGrant(variables.grant_uuid);
    },
  });
}
