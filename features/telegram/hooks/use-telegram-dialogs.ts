"use client";

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { queryClient } from "@/shared/api/query-client";
import { readScopeKeyFromLocation, useScopeKey } from "@/shared/tenancy";

import {
  telegramMessagingLoadDialogs,
  telegramMessagingSearchDialogs,
} from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import type {
  EnrichedDialogResult,
  EntityType,
  LoadDialogsRequest,
  SearchDialogsRequest,
} from "@/shared/api/generated/models";

import { telegramKeys } from "../model/query-keys";
import { useActiveTelegramSession } from "./use-telegram-auth";

/**
 * The Telegram chat list, held by TanStack Query.
 *
 * This replaced a Zustand store that fetched through `queryClient.fetchQuery`,
 * copied the response into its own state and let `persist` mirror that to
 * localStorage — three copies of one list, the last of which survived logout
 * (only a tenant switch reset the store) carrying chat titles and phone
 * numbers with it.
 *
 * The store's `isSearchMode` flag went with it. Search mode was never
 * independent state: the chat panel already holds the query string it typed,
 * so "searching" is `Boolean(query)` and the two could disagree only by bug.
 *
 * Realtime and read receipts edit the cached list through
 * `model/dialogs-cache.ts`.
 *
 * **The list moves on realtime, not a timer.** `telegram_message` on
 * `notifications:user-{id}` patches the cached list through
 * `model/dialogs-cache.ts` — unread counts, last-message date and ordering,
 * which is also what keeps the topbar badge honest. It used to refetch every
 * 15 s as well, because the telegram-service could not reach Centrifugo
 * (`CENTRIFUGO_HTTP_API_URL` unset, and its `publish()` never raises, so every
 * publish failed silently); that is fixed and the fallback is gone (BAC-402).
 *
 * A message that somehow arrives without a publication now waits for the next
 * mount or an explicit refetch rather than up to 15 s — the trade the ticket
 * asked for. Search results were never polled: a query answers what was typed,
 * not what is new.
 */

const EMPTY: EnrichedDialogResult[] = [];

const DEFAULT_LIMIT = 100;
const SEARCH_ENTITY_TYPES: EntityType[] = ["user", "group", "channel"];

/**
 * The chat list for a session. The one hook that fetches it — pass the active
 * session's uuid, or `null`/`undefined` before there is one.
 */
function useTelegramDialogsQuery(
  sessionUuid: string | null | undefined,
  options?: Partial<LoadDialogsRequest>,
) {
  const scopeKey = useScopeKey();
  const request: LoadDialogsRequest = useMemo(
    () => ({ limit: DEFAULT_LIMIT, ...options }),
    [options],
  );

  return useQuery({
    queryKey: telegramKeys.dialogs(scopeKey, sessionUuid ?? "none", request),
    queryFn: () => telegramMessagingLoadDialogs(request, { session_uuid: sessionUuid! }),
    enabled: Boolean(scopeKey) && Boolean(sessionUuid),
  });
}

/**
 * Chats matching `query`. Disabled on an empty query, which is what "not
 * searching" means — no separate flag, and nothing to clear.
 *
 * Debounce the query string in the caller: this fires on every distinct value.
 */
function useTelegramDialogSearchQuery(sessionUuid: string | null | undefined, query: string) {
  const scopeKey = useScopeKey();
  const trimmed = query.trim();
  const request: SearchDialogsRequest = useMemo(
    () => ({ query: trimmed, limit: DEFAULT_LIMIT, entity_types: SEARCH_ENTITY_TYPES }),
    [trimmed],
  );

  return useQuery({
    queryKey: telegramKeys.dialogSearch(scopeKey, sessionUuid ?? "none", request),
    queryFn: () => telegramMessagingSearchDialogs(request, { session_uuid: sessionUuid! }),
    enabled: Boolean(scopeKey) && Boolean(sessionUuid) && trimmed.length > 0,
  });
}

/**
 * What the chat list should show: search results while a query is typed, the
 * plain list otherwise. The store's `selectActiveDialogs` in hook form.
 */
export function useTelegramActiveDialogs(
  sessionUuid: string | null | undefined,
  searchQuery: string,
) {
  const listQuery = useTelegramDialogsQuery(sessionUuid);
  const searchQueryResult = useTelegramDialogSearchQuery(sessionUuid, searchQuery);

  const isSearching = searchQuery.trim().length > 0;
  const active = isSearching ? searchQueryResult : listQuery;

  const dialogs = isSearching
    ? ((searchQueryResult.data?.results ?? EMPTY) as EnrichedDialogResult[])
    : (listQuery.data?.dialogs ?? EMPTY);

  return {
    dialogs,
    isSearching,
    // First load only. `isFetching` would also be true on every background
    // poll, and the list renders skeletons off this flag.
    isLoading: active.isLoading,
    error: active.error ? active.error.message : null,
    totalCount: isSearching
      ? (searchQueryResult.data?.total_count ?? 0)
      : (listQuery.data?.total_count ?? 0),
    unreadCount: isSearching ? 0 : (listQuery.data?.unread_count ?? 0),
    trackedCount: isSearching ? 0 : (listQuery.data?.tracked_count ?? 0),
  };
}

/**
 * Read-only view of the cached chat list. `enabled: false` — a badge in the
 * topbar must not pull the whole chat list onto a screen that shows no chats;
 * it reports on whatever the panel already fetched.
 *
 * The active session is read here rather than passed in, so these keep the
 * argument-free shape their callers used when a single store held the list.
 */
function useCachedDialogsQuery() {
  const activeSession = useActiveTelegramSession();
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: telegramKeys.dialogs(scopeKey, activeSession?.uuid ?? "none", {
      limit: DEFAULT_LIMIT,
    }),
    queryFn: () =>
      telegramMessagingLoadDialogs({ limit: DEFAULT_LIMIT }, { session_uuid: activeSession!.uuid }),
    enabled: false,
  });
}

export function useTelegramDialogsList(): EnrichedDialogResult[] {
  return useCachedDialogsQuery().data?.dialogs ?? EMPTY;
}

/** True only until the list has loaded once — a background poll is not "loading". */
export function useIsTelegramDialogsLoading(): boolean {
  return useCachedDialogsQuery().isLoading;
}

export function useTelegramDialogsTotalCount(): number {
  return useCachedDialogsQuery().data?.total_count ?? 0;
}

export function useTelegramDialogsUnreadCount(): number {
  return useCachedDialogsQuery().data?.unread_count ?? 0;
}

/** A stable lookup over the cached list — the store's `getDialogById`. */
export function useGetDialogById() {
  const dialogs = useTelegramDialogsList();
  return useCallback(
    (dialogId: number) => dialogs.find((dialog) => dialog.id === dialogId) ?? null,
    [dialogs],
  );
}

/**
 * Refetch the chat list now — after sending a first message, or when a panel
 * opens onto a session whose list may be stale.
 *
 * `fetchQuery`, not `invalidateQueries`: the callers want the failure, and an
 * invalidation resolves quietly whether or not the refetch succeeded.
 *
 * `staleTime: 0` is what makes it a refresh. Under the client's one-minute
 * default, a list fetched moments ago is still fresh and `fetchQuery` resolves
 * from the cache without asking the server — which is exactly the case the
 * first message to a looked-up username hits: the panel has just loaded the
 * list, and the new conversation would stay invisible for a minute.
 */
export function refreshTelegramDialogs(sessionUuid: string) {
  const request: LoadDialogsRequest = { limit: DEFAULT_LIMIT };
  return queryClient.fetchQuery({
    queryKey: telegramKeys.dialogs(readScopeKeyFromLocation(), sessionUuid, request),
    queryFn: () => telegramMessagingLoadDialogs(request, { session_uuid: sessionUuid }),
    staleTime: 0,
  });
}
