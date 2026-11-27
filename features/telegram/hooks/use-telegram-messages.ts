"use client";

/**
 * Telegram messages — the chat history, and everything that writes to it.
 *
 * The history is a paginated query cache entry (see `model/messages-cache.ts`
 * for the paging and the local patches); the five write actions are mutations
 * that patch that entry with what the server answered. This replaced a Zustand
 * store that kept its own merged copy of every open chat and persisted five of
 * them to localStorage.
 *
 * **Sessions are implicit.** Every screen reads the active session anyway, so
 * the read hooks take a chat id alone. The mutations still take the session
 * uuid their callers already hold, unchanged from the store's signatures.
 */

import { useCallback, useMemo } from "react";
import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";

import {
  telegramMessagingDeleteMessages,
  telegramMessagingEditMessage,
  telegramMessagingGetChatParticipants,
  telegramMessagingPinMessage,
  telegramMessagingSendMessage,
  telegramMessagingUnpinMessage,
} from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import type {
  AppTelegramSchemasMessagingMessageResponse,
  DeleteMessagesResponse,
  MessageInfo,
  ParticipantInfo,
  PinMessageResponse,
  UnpinMessageResponse,
} from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";

import {
  appendSentMessageToCache,
  chatHistoryQueryOptions,
  EMPTY_MESSAGES,
  flattenChronological,
  hasCachedChatHistory,
  refetchChatHistory,
  removeMessagesFromCache,
  replaceMessageInCache,
  setMessagePinnedInCache,
} from "../model/messages-cache";
import { telegramKeys } from "../model/query-keys";
import { useActiveTelegramSession } from "./use-telegram-sessions";
import { useScopeKey } from "@/shared/tenancy";

/** Query keys need a string and a number even when the query is off. */
const NO_SESSION = "";
const NO_CHAT = 0;

export interface TelegramChatMessages {
  /** Oldest → newest, every page loaded so far. */
  messages: MessageInfo[];
  /** More history behind the oldest loaded message. */
  hasMore: boolean;
  /** First page still in flight — nothing to render yet. */
  isLoading: boolean;
  /** "Load older" in flight; the list stays on screen. */
  isLoadingOlder: boolean;
  /** Message for the inline "couldn't load this chat" state, or `null`. */
  loadError: string | null;
  /** Fetch one more page of older history; rejects so callers can toast. */
  loadOlder: () => Promise<void>;
  /** Re-run the load after a failure — the inline fallback's Retry. */
  retry: () => Promise<void>;
}

/**
 * A chat's history. Mounting this IS the load — opening a chat used to mean
 * calling `loadMessages(...)` from an effect, which is what let the store and
 * the cache drift apart in the first place.
 *
 * New messages arrive on realtime alone: `telegram_message` on
 * `notifications:user-{id}` runs `pullNewMessagesIntoCache` for the chat. The
 * open chat also polled every 5 s until BAC-402, because the telegram-service
 * could not reach Centrifugo (`CENTRIFUGO_HTTP_API_URL` unset, and its
 * `publish()` never raises, so every publish failed silently). That is fixed,
 * so the timer is gone — a message now costs one pull, not twelve a minute.
 */
export function useTelegramChatMessages(chatId: number | null | undefined): TelegramChatMessages {
  const activeSession = useActiveTelegramSession();
  const scopeKey = useScopeKey();
  const sessionUuid = activeSession?.uuid;
  const enabled = Boolean(scopeKey) && Boolean(sessionUuid) && chatId != null;

  const query = useInfiniteQuery({
    ...chatHistoryQueryOptions(scopeKey, sessionUuid ?? NO_SESSION, chatId ?? NO_CHAT),
    enabled,
    select: flattenChronological,
  });

  // `fetchNextPage` / `refetch` report failures on the query rather than
  // rejecting; the call sites toast on a rejection, so hand them one.
  const { fetchNextPage, refetch } = query;
  const loadOlder = useCallback(async () => {
    const result = await fetchNextPage();
    if (result.isError) throw result.error;
  }, [fetchNextPage]);
  const retry = useCallback(async () => {
    const result = await refetch();
    if (result.isError) throw result.error;
  }, [refetch]);

  return {
    messages: query.data ?? EMPTY_MESSAGES,
    hasMore: query.hasNextPage,
    isLoading: enabled && query.isPending,
    isLoadingOlder: query.isFetchingNextPage,
    loadError: query.error ? getApiErrorMessage(query.error, "Failed to load messages") : null,
    loadOlder,
    retry,
  };
}

interface SendMessageOptions {
  reply_to_message_id?: number | null;
  parse_mode?: "markdown" | "html" | null;
  disable_web_page_preview?: boolean;
  silent?: boolean;
  files?: File[] | null;
  /**
   * What to address the message to, when the numeric id is not enough.
   * Telegram can only resolve a bare id for peers the account has already
   * opened; a first message to someone found by username must be sent to
   * that username. `chatId` stays the local cache key either way.
   */
  peer?: string | null;
}

interface SendMessageVariables {
  sessionUuid: string;
  chatId: number;
  text: string | null;
  options?: SendMessageOptions;
}

/**
 * Send a message (with files, a reply target, or to a username the chat id
 * cannot address yet). The sent message is patched into the cached history, so
 * the bubble appears without a refetch — as it did when the store held the list.
 */
export function useSendMessage() {
  const { mutateAsync } = useMutation({
    mutationFn: async ({ sessionUuid, chatId, text, options }: SendMessageVariables) => {
      const response = await telegramMessagingSendMessage({
        session_uuid: sessionUuid,
        chat_id: options?.peer || String(chatId),
        message: text || "",
        reply_to_message_id: options?.reply_to_message_id,
        parse_mode: options?.parse_mode,
        disable_web_page_preview: options?.disable_web_page_preview,
        silent: options?.silent,
        files: options?.files ?? undefined,
      });

      if (!response.success || !response.message) {
        throw new Error(response.error_message || "Failed to send message");
      }

      return response.message;
    },
    onSuccess: (message, { sessionUuid, chatId }) => {
      // Sending into a chat whose first page is still loading (or was never
      // opened) has nothing to patch — and that page may have been requested
      // before the message existed, so ask for it again.
      if (!hasCachedChatHistory(sessionUuid, chatId)) {
        void refetchChatHistory(sessionUuid, chatId);
        return;
      }
      appendSentMessageToCache(sessionUuid, chatId, message);
    },
  });

  return useCallback(
    async (
      sessionUuid: string,
      chatId: number,
      text: string | null,
      options?: SendMessageOptions,
    ): Promise<void> => {
      await mutateAsync({ sessionUuid, chatId, text, options });
    },
    [mutateAsync],
  );
}

interface EditMessageVariables {
  sessionUuid: string;
  chatId: number;
  messageId: number;
  newText: string;
  parseMode?: "markdown" | "html" | null;
}

/**
 * Edit a sent message. The cached row is replaced with what came back, so the
 * bubble updates the moment the edit lands — an invalidation would refetch
 * every loaded page to learn the same thing.
 */
export function useEditMessage() {
  const { mutateAsync } = useMutation({
    mutationFn: ({ sessionUuid, chatId, messageId, newText, parseMode }: EditMessageVariables) =>
      telegramMessagingEditMessage(
        {
          chat_id: chatId,
          message_id: messageId,
          new_text: newText,
          parse_mode: parseMode ?? null,
        },
        { session_uuid: sessionUuid },
      ),
    onSuccess: (response, { sessionUuid, chatId, messageId, newText }) => {
      if (!response.success) return;
      replaceMessageInCache(sessionUuid, chatId, messageId, response.message, newText);
    },
  });

  return useCallback(
    (
      sessionUuid: string,
      chatId: number,
      messageId: number,
      newText: string,
      options?: { parse_mode?: "markdown" | "html" | null },
    ): Promise<AppTelegramSchemasMessagingMessageResponse> =>
      mutateAsync({ sessionUuid, chatId, messageId, newText, parseMode: options?.parse_mode }),
    [mutateAsync],
  );
}

interface DeleteMessagesVariables {
  sessionUuid: string;
  chatId: number;
  messageIds: number[];
  revoke: boolean;
}

/** Delete messages; they leave the cached pages on success. */
export function useDeleteMessages() {
  const { mutateAsync } = useMutation({
    mutationFn: ({ sessionUuid, chatId, messageIds, revoke }: DeleteMessagesVariables) =>
      telegramMessagingDeleteMessages(
        { chat_id: chatId, message_ids: messageIds, revoke },
        { session_uuid: sessionUuid },
      ),
    onSuccess: (response, { sessionUuid, chatId, messageIds }) => {
      if (!response.success) return;
      removeMessagesFromCache(sessionUuid, chatId, messageIds, response.deleted_count ?? 0);
    },
  });

  return useCallback(
    (
      sessionUuid: string,
      chatId: number,
      messageIds: number[],
      revoke: boolean = true,
    ): Promise<DeleteMessagesResponse> => mutateAsync({ sessionUuid, chatId, messageIds, revoke }),
    [mutateAsync],
  );
}

interface PinMessageVariables {
  sessionUuid: string;
  chatId: number;
  messageId: number;
  options?: { notify?: boolean; pm_oneside?: boolean };
}

export function usePinMessage() {
  const { mutateAsync } = useMutation({
    mutationFn: ({ sessionUuid, chatId, messageId, options }: PinMessageVariables) =>
      telegramMessagingPinMessage(
        { chat_id: chatId, message_id: messageId, ...options },
        { session_uuid: sessionUuid },
      ),
    onSuccess: (response, { sessionUuid, chatId, messageId }) => {
      if (!response.success) return;
      setMessagePinnedInCache(sessionUuid, chatId, messageId, true);
    },
  });

  return useCallback(
    (
      sessionUuid: string,
      chatId: number,
      messageId: number,
      options?: { notify?: boolean; pm_oneside?: boolean },
    ): Promise<PinMessageResponse> => mutateAsync({ sessionUuid, chatId, messageId, options }),
    [mutateAsync],
  );
}

interface UnpinMessageVariables {
  sessionUuid: string;
  chatId: number;
  messageId?: number | null;
}

/** Unpin one message, or every pinned message in the chat when given no id. */
export function useUnpinMessage() {
  const { mutateAsync } = useMutation({
    mutationFn: ({ sessionUuid, chatId, messageId }: UnpinMessageVariables) =>
      telegramMessagingUnpinMessage(
        { chat_id: chatId, message_id: messageId },
        { session_uuid: sessionUuid },
      ),
    onSuccess: (response, { sessionUuid, chatId, messageId }) => {
      if (!response.success) return;
      setMessagePinnedInCache(sessionUuid, chatId, messageId, false);
    },
  });

  return useCallback(
    (
      sessionUuid: string,
      chatId: number,
      messageId?: number | null,
    ): Promise<UnpinMessageResponse> => mutateAsync({ sessionUuid, chatId, messageId }),
    [mutateAsync],
  );
}

/** Stable identity for the empty case, as with the messages list. */
const EMPTY_PARTICIPANTS: ParticipantInfo[] = [];
/** One page is the whole list for a mention popover — it filters client-side. */
const PARTICIPANTS_LIMIT = 100;

export interface TelegramChatParticipants {
  participants: ParticipantInfo[];
  isLoading: boolean;
  /** The load failed — the popover says so instead of showing an empty list. */
  isError: boolean;
}

/**
 * Who is in this chat, for @-mentions. `enabled` is the popover's visibility:
 * the list is only worth fetching while it is open, and the query's own
 * de-duplication replaced the once-guard the popover used to keep in a ref.
 */
export function useTelegramChatParticipants(
  chatId: number | null | undefined,
  enabled = true,
): TelegramChatParticipants {
  const activeSession = useActiveTelegramSession();
  const scopeKey = useScopeKey();
  const sessionUuid = activeSession?.uuid;
  const isEnabled = enabled && Boolean(scopeKey) && Boolean(sessionUuid) && chatId != null;

  const params = useMemo(() => ({ query: "", limit: PARTICIPANTS_LIMIT, offset: 0 }), []);

  const query = useQuery({
    queryKey: telegramKeys.participants(
      scopeKey,
      sessionUuid ?? NO_SESSION,
      chatId ?? NO_CHAT,
      params,
    ),
    queryFn: () =>
      telegramMessagingGetChatParticipants(
        { chat_id: chatId!, ...params },
        { session_uuid: sessionUuid! },
      ),
    enabled: isEnabled,
    select: (response) => response.participants ?? EMPTY_PARTICIPANTS,
  });

  return {
    participants: query.data ?? EMPTY_PARTICIPANTS,
    isLoading: isEnabled && query.isPending,
    isError: query.isError,
  };
}
