/**
 * Message-turn mutations. `send`/`start`/`regenerate` return 202
 * `RunAcceptedResponse` — the reply itself streams in over Centrifugo (see
 * `realtime/use-deep-agent-realtime.ts`), which writes it into the
 * `history` cache directly (no refetch) on the run's terminal event. But
 * `send`'s 202 body already carries the just-created USER message's real
 * uuid + content synchronously — `useSendDeepMessageMutation` patches that
 * straight into history too, so the user's own bubble appears instantly
 * with zero network round trip. (`useStartDeepMessageMutation`, a brand-new
 * conversation, has no cached history to patch into yet — that gets its one
 * legitimate natural fetch once `conversationUuid` goes non-null instead;
 * its `lists` invalidation IS a real, low-frequency need — a genuinely new
 * conversation has to appear in the switcher. `useSendDeepMessageMutation`
 * used to invalidate `lists` on every single turn too — removed: an
 * existing conversation's `last_message_at` drifting slightly stale in a
 * not-currently-open switcher isn't worth a full list refetch per message.)
 * `edit`'s active leaf moves immediately (mirrors the backend's
 * `_dispatch_turn`), `regenerate`'s does not move until the new reply lands
 * (`message_uuid` is null in its 202 body) — so only `edit` invalidates
 * history eagerly here. `regenerate` instead takes the old reply (and what
 * followed it) out of the cached thread at once: the new reply streams into
 * its place, and reading the history back on completion is the caller's part
 * (`expectRun(…, { refetchOnComplete: true })`).
 *
 * Every request carries the chat's scope header (`useDeepAgentScope`): what the
 * assistant reads for this turn is the pill's pick, not the page's selection.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { dropHistoryFromMessage, patchHistoryWithMessage } from "../lib/patch-history-cache";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import type {
  DeepEditMessageRequest,
  DeepSendMessageRequest,
  DeepStartMessageRequest,
} from "../model/types";

/** The front door — omit `conversation_uuid` in `data` to start a new thread. */
export function useStartDeepMessageMutation() {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (data: DeepStartMessageRequest) => deepAgentApi.startMessage(data, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: deepAgentKeys.lists(scopeKey) });
    },
  });
}

export function useSendDeepMessageMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (data: DeepSendMessageRequest) =>
      deepAgentApi.sendMessage(conversationUuid, data, requestOptions),
    onSuccess: (result, variables) => {
      // With files the message's attachments (and their download links) exist only
      // server-side — the upload returns bare uuids — so read the history back
      // rather than patch in a message without them.
      if (variables.file_uuids?.length) {
        void queryClient.invalidateQueries({
          queryKey: deepAgentKeys.history(scopeKey, conversationUuid),
        });
        return;
      }
      if (!result.message_uuid) return;
      patchHistoryWithMessage(queryClient, scopeKey, conversationUuid, {
        uuid: result.message_uuid,
        role: "user",
        content: variables.content,
        created_at: new Date().toISOString(),
        attachments: [],
      });
    },
  });
}

export function useEditDeepMessageMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: ({ messageUuid, data }: { messageUuid: string; data: DeepEditMessageRequest }) =>
      deepAgentApi.editMessage(conversationUuid, messageUuid, data, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: deepAgentKeys.history(scopeKey, conversationUuid),
      });
    },
  });
}

export function useRegenerateDeepMessageMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (messageUuid: string) =>
      deepAgentApi.regenerateMessage(conversationUuid, messageUuid, requestOptions),
    onSuccess: (_result, messageUuid) => {
      // The forked reply leaves the thread now — not when the new one lands — or
      // both show, one above the other, until the next full read.
      dropHistoryFromMessage(queryClient, scopeKey, conversationUuid, messageUuid);
    },
  });
}

export function useSelectDeepBranchMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (messageUuid: string) =>
      deepAgentApi.selectBranch(conversationUuid, messageUuid, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: deepAgentKeys.history(scopeKey, conversationUuid),
      });
    },
  });
}

export function useDeleteDeepMessageMutation(conversationUuid: string) {
  const queryClient = useQueryClient();
  const { scopeKey, requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: (messageUuid: string) =>
      deepAgentApi.deleteMessage(conversationUuid, messageUuid, requestOptions),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: deepAgentKeys.history(scopeKey, conversationUuid),
      });
    },
  });
}
