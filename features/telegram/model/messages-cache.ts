"use client";

import { infiniteQueryOptions, type InfiniteData } from "@tanstack/react-query";

import { telegramMessagingGetChatMessages } from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import type { GetChatMessagesResponse, MessageInfo } from "@/shared/api/generated/models";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { queryClient } from "@/shared/api/query-client";
import { logger } from "@/shared/lib/logger";
import { readScopeKeyFromLocation } from "@/shared/tenancy";

import { telegramKeys } from "./query-keys";

/**
 * A chat's message history in the TanStack Query cache.
 *
 * This replaced the `chats` map in `telegram-messages.store.ts`, which fetched
 * each page through `queryClient.fetchQuery` and then copied the result into
 * its own merged list — two copies of every message, the second of which
 * `persist` mirrored to localStorage for the five most recent chats (message
 * text and sender names surviving logout, since only a tenant switch reset the
 * store). The cache entry under `telegramKeys.chatHistory()` is the only copy
 * now, and `queryClient.clear()` on logout empties it.
 *
 * **Paging.** The endpoint returns a page NEWEST-FIRST and pages backwards:
 * `offset_id` asks for messages older than that id. So TanStack's "next page"
 * is older history, `pages[0]` is the newest batch, and
 * {@link flattenChronological} is what turns the two nestings into the single
 * oldest→newest array the message list renders. The store's `nextOffsetId` /
 * `oldestMessageId` / `newestMessageId` bookkeeping all collapses into that —
 * the page param IS the cursor.
 *
 * **Local writes.** Sending, editing, deleting, pinning and unpinning patch
 * the cached pages here instead of invalidating: an invalidation of an infinite
 * query refetches every loaded page, and the server response the mutation
 * already holds is the same row a refetch would bring back.
 *
 * **New messages.** A `telegram_message` notification names the chat but
 * carries no message, so {@link pullNewMessagesIntoCache} asks the server for
 * what is newer than the newest cached message (`min_id`) and prepends the
 * answer — the one place the cache is written from a fetch that is not the
 * query's own. The open chat runs the same pull on a timer
 * (`useTelegramChatMessages`), for the notifications that never come.
 *
 * **Scope.** The entry is keyed on the page's scope key like every Telegram
 * read: the hook passes its own, the imperative writers below read it from
 * the URL and the cached context (`readScopeKeyFromLocation`), and the
 * realtime pull walks every scope's cached histories by key.
 */

const PAGE_SIZE = 50;

type MessagePages = InfiniteData<GetChatMessagesResponse, number | undefined>;

/** Stable identity so `messages ?? EMPTY` doesn't hand out a new array each render. */
export const EMPTY_MESSAGES: MessageInfo[] = [];

/** The oldest message of a page — the raw page is newest-first. */
const oldestIdOf = (page: GetChatMessagesResponse): number | undefined =>
  page.messages?.[page.messages.length - 1]?.message_id;

export const chatHistoryQueryOptions = (
  scopeKey: QueryScope,
  sessionUuid: string,
  chatId: number,
) =>
  infiniteQueryOptions({
    queryKey: telegramKeys.chatHistory(scopeKey, sessionUuid, chatId),
    queryFn: ({ pageParam }) =>
      telegramMessagingGetChatMessages(
        {
          chat_id: chatId,
          limit: PAGE_SIZE,
          ...(pageParam === undefined ? {} : { offset_id: pageParam }),
        },
        { session_uuid: sessionUuid },
      ),
    initialPageParam: undefined as number | undefined,
    // Older history, keyed by the oldest id we hold — what `loadOlderMessages`
    // passed as `offset_id`. `next_offset_id` is the server's own answer to the
    // same question and stands in when a page comes back empty.
    getNextPageParam: (lastPage) =>
      lastPage.has_more
        ? (oldestIdOf(lastPage) ?? lastPage.next_offset_id ?? undefined)
        : undefined,
  });

/**
 * Pages (newest batch first, each newest-first) → one oldest→newest list.
 * Module-level so `select` keeps its memoised result between renders.
 */
export const flattenChronological = (data: MessagePages): MessageInfo[] =>
  [...data.pages].reverse().flatMap((page) => [...(page.messages ?? [])].reverse());

/** The page's entry for this chat — the scope read from the URL + cached context. */
const historyKey = (sessionUuid: string, chatId: number) =>
  telegramKeys.chatHistory(readScopeKeyFromLocation(), sessionUuid, chatId);

const patchPagesByKey = (
  queryKey: readonly unknown[],
  update: (previous: MessagePages) => MessagePages,
): void => {
  queryClient.setQueryData<MessagePages>(queryKey, (previous) =>
    previous ? update(previous) : previous,
  );
};

const patchPages = (
  sessionUuid: string,
  chatId: number,
  update: (previous: MessagePages) => MessagePages,
): void => patchPagesByKey(historyKey(sessionUuid, chatId), update);

/** Has this chat's history been fetched at all? */
export const hasCachedChatHistory = (sessionUuid: string, chatId: number): boolean =>
  queryClient.getQueryData<MessagePages>(historyKey(sessionUuid, chatId)) !== undefined;

/** Apply `patch` to every message the predicate picks, across all loaded pages. */
const patchMessages = (
  sessionUuid: string,
  chatId: number,
  matches: (message: MessageInfo) => boolean,
  patch: (message: MessageInfo) => MessageInfo,
): void => {
  patchPages(sessionUuid, chatId, (previous) => ({
    ...previous,
    pages: previous.pages.map((page) => ({
      ...page,
      messages: page.messages?.map((message) => (matches(message) ? patch(message) : message)),
    })),
  }));
};

/**
 * Messages newer than anything cached, newest-first as the endpoint returns
 * them. They belong at the newest end, which is the FRONT of the first page
 * (pages are newest-first). A message already held on any page — one this
 * client sent, or one two overlapping fetches both brought back — is skipped,
 * so the list never shows a row twice.
 *
 * Nothing is seeded for a chat whose history is not cached yet — a fabricated
 * page would make the pending fetch look like it had already happened.
 */
export function prependMessagesToCache(
  sessionUuid: string,
  chatId: number,
  incoming: MessageInfo[],
): void {
  prependMessagesToKey(historyKey(sessionUuid, chatId), incoming);
}

/** `prependMessagesToCache` for an entry found by key — any scope's (the realtime pull). */
function prependMessagesToKey(queryKey: readonly unknown[], incoming: MessageInfo[]): void {
  patchPagesByKey(queryKey, (previous) => {
    const [newest, ...rest] = previous.pages;
    if (!newest) return previous;

    const known = new Set(
      previous.pages.flatMap((page) => page.messages?.map((message) => message.message_id) ?? []),
    );
    const fresh = incoming.filter((message) => !known.has(message.message_id));
    if (fresh.length === 0) return previous;

    return {
      ...previous,
      pages: [
        {
          ...newest,
          messages: [...fresh, ...(newest.messages ?? [])],
          total_count: (newest.total_count ?? 0) + fresh.length,
        },
        ...rest,
      ],
    };
  });
}

/**
 * A message this client just sent. For a chat whose history is not cached the
 * caller refetches instead (see `useSendMessage`).
 */
export function appendSentMessageToCache(
  sessionUuid: string,
  chatId: number,
  message: MessageInfo,
): void {
  prependMessagesToCache(sessionUuid, chatId, [message]);
}

/** The edited row, as the server returned it — `text` falls back to what we sent. */
export function replaceMessageInCache(
  sessionUuid: string,
  chatId: number,
  messageId: number,
  edited: MessageInfo | null | undefined,
  fallbackText: string,
): void {
  patchMessages(
    sessionUuid,
    chatId,
    (message) => message.message_id === messageId,
    (message) => ({ ...message, ...(edited ?? {}), text: edited?.text ?? fallbackText }),
  );
}

/** Deleted messages disappear from every page; `total_count` follows on the first. */
export function removeMessagesFromCache(
  sessionUuid: string,
  chatId: number,
  messageIds: number[],
  deletedCount: number,
): void {
  const ids = new Set(messageIds);

  patchPages(sessionUuid, chatId, (previous) => ({
    ...previous,
    pages: previous.pages.map((page, index) => ({
      ...page,
      messages: page.messages?.filter((message) => !ids.has(message.message_id)),
      ...(index === 0 ? { total_count: Math.max(0, (page.total_count ?? 0) - deletedCount) } : {}),
    })),
  }));
}

/** Pin state for one message, or — with `messageId: null` — for the whole chat. */
export function setMessagePinnedInCache(
  sessionUuid: string,
  chatId: number,
  messageId: number | null | undefined,
  isPinned: boolean,
): void {
  patchMessages(
    sessionUuid,
    chatId,
    (message) => (messageId ? message.message_id === messageId : true),
    (message) => ({ ...message, is_pinned: isPinned }),
  );
}

/** Drop what is cached and fetch the chat again — the send-before-load path. */
export function refetchChatHistory(sessionUuid: string, chatId: number): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: historyKey(sessionUuid, chatId) });
}

/**
 * `["telegram", <scope>, "messages", sessionUuid, chatId, "history"]` — see
 * `telegramKeys.chatHistory`. The realtime pull walks every scope's entries
 * (`telegramKeys.root`) and picks them by shape: a chat cached under another
 * selection must not stay stale for when the user flips back.
 */
const HISTORY_ROOT = telegramKeys.root;
const isHistoryKey = (
  key: readonly unknown[],
): key is readonly [string, unknown, "messages", string, number, "history"] =>
  key.length === 6 && key[2] === "messages" && key[5] === "history";

interface CachedHistory {
  sessionUuid: string;
  chatId: number;
  queryKey: readonly unknown[];
  /** `undefined` while the first page is still in flight. */
  data: MessagePages | undefined;
  /** Somebody is rendering this chat right now. */
  isWatched: boolean;
}

/**
 * Every cached history for any of these chat ids under this session — or,
 * when the notification names none (the service's auto-reconnect path), under
 * whatever session fetched it: the same group can be open under two accounts.
 */
function findCachedHistories(
  chatIds: readonly number[],
  sessionUuid?: string | null,
): CachedHistory[] {
  const wanted = new Set(chatIds);

  return queryClient
    .getQueryCache()
    .findAll({ queryKey: HISTORY_ROOT })
    .flatMap((query) => {
      const key = query.queryKey;
      if (!isHistoryKey(key)) return [];
      const [, , , cachedSessionUuid, chatId] = key;
      if (typeof cachedSessionUuid !== "string" || typeof chatId !== "number") return [];
      if (sessionUuid && cachedSessionUuid !== sessionUuid) return [];
      if (!wanted.has(chatId)) return [];

      return [
        {
          sessionUuid: cachedSessionUuid,
          chatId,
          queryKey: query.queryKey,
          data: query.state.data as MessagePages | undefined,
          isWatched: query.getObserversCount() > 0,
        },
      ];
    });
}

/**
 * A `telegram_message` notification named one of these chats. The notification
 * carries no message body — only the chat — so the message has to come from
 * the server, and what happens depends on who is looking:
 *
 *  - A chat on screen asks for everything newer than the newest message it
 *    holds (`min_id`) and prepends the answer. A full page back means more
 *    arrived than one request covers, so the whole history is refetched rather
 *    than left with a hole in the middle.
 *  - A cached chat nobody is rendering is only marked stale: its next opening
 *    refetches, and no request is spent on a chat that is not on screen.
 *  - A chat whose first page is still in flight is left alone — the request
 *    being answered now will carry the message.
 *
 * `chatIds` are the ids the notification's `chat_id` may stand for (raw,
 * absolute, without the supergroup prefix — see `useTelegramRealtime`); the
 * cache is keyed by whichever of them the dialog list used. `messageId`, when
 * the notification names one, lets an open chat that already holds that row
 * (a message this client sent, announced back as `out`) skip the request.
 * `sessionUuid` limits the pull to that account's caches; `null` means every
 * account's, for a notification that does not say which.
 *
 * Rejections are the caller's to report: the realtime bus does that for a
 * returned promise (docs/guides/error-handling.md §2.6).
 */
export async function pullNewMessagesIntoCache(
  chatIds: readonly number[],
  messageId?: number | null,
  sessionUuid?: string | null,
): Promise<void> {
  await Promise.all(
    findCachedHistories(chatIds, sessionUuid).map(
      async ({ sessionUuid, chatId, queryKey, data, isWatched }) => {
        if (!data) return;

        if (!isWatched) {
          await queryClient.invalidateQueries({ queryKey, refetchType: "none" });
          return;
        }

        const cached = flattenChronological(data);
        if (messageId != null && cached.some((message) => message.message_id === messageId)) return;

        const newestId = cached.at(-1)?.message_id;
        const response = await telegramMessagingGetChatMessages(
          {
            chat_id: chatId,
            limit: PAGE_SIZE,
            ...(newestId === undefined ? {} : { min_id: newestId }),
          },
          { session_uuid: sessionUuid },
        );

        const incoming = response.messages ?? [];
        if (incoming.length === 0) return;
        // Ids only — message text never goes near the console (dev-only line).
        logger.debug("[telegram] new messages pulled", {
          chatId,
          newestId,
          received: incoming.map((message) => message.message_id),
        });
        if (incoming.length >= PAGE_SIZE) {
          await queryClient.invalidateQueries({ queryKey });
          return;
        }

        prependMessagesToKey(queryKey, incoming);
      },
    ),
  );
}
