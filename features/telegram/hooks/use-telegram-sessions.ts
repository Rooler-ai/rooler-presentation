"use client";

import { useCallback } from "react";
import { useIsMutating, useMutation, useQuery } from "@tanstack/react-query";

import type {
  TelegramSessionInfo,
  TelegramSessionListResponse,
} from "@/shared/api/generated/models";
import { useScopeKeyOptional } from "@/shared/tenancy";

import {
  activateTelegramSession,
  activeSessionOf,
  deleteTelegramSession,
  disconnectTelegramSession,
  EMPTY_SESSIONS,
  telegramSessionMutationKey,
  telegramSessionsQueryOptions,
} from "../model/telegram-sessions";
import {
  selectSelectedSessionUuid,
  useTelegramSelectedSessionStore,
} from "../model/stores/telegram-selected-session.store";

/**
 * The connected Telegram accounts, read from the query cache.
 *
 * **One writer, many readers.** The list is filled by
 * `refreshTelegramSessions()` — the provider's bootstrap, and every mutation
 * below once it has changed something server-side. Every hook here is
 * `enabled: false` and only observes that cache entry, so a dialog row asking
 * "which session am I on?" never starts a request of its own (this is what the
 * store's `sessions` field did, minus the localStorage copy of it).
 *
 * `useScopeKeyOptional`: `TelegramProvider` reads these from the root layout,
 * above `app/[org]` — `null` there means the off-tenant entry, which nothing fills.
 */
function useCachedSessionList() {
  const scopeKey = useScopeKeyOptional();
  return useQuery({ ...telegramSessionsQueryOptions(scopeKey), enabled: false });
}

export function useTelegramSessions(): TelegramSessionInfo[] {
  return useCachedSessionList().data?.sessions ?? EMPTY_SESSIONS;
}

/**
 * The list, fetched when it is missing or stale — the exception to "one
 * writer". Only for a screen that decides "is Telegram connected at all"
 * (the chat panel): the cached read above never fetches, so a failed or
 * dropped bootstrap left it empty and showed a connected account the connect
 * screen. Same cache entry, so every reader sees what it loads.
 */
export function useTelegramSessionsQuery() {
  const scopeKey = useScopeKeyOptional();
  return useQuery({ ...telegramSessionsQueryOptions(scopeKey), enabled: Boolean(scopeKey) });
}

/** The account the messaging screens use — see `activeSessionOf`. */
export function useActiveTelegramSession(): TelegramSessionInfo | null {
  const selectedUuid = useTelegramSelectedSessionStore(selectSelectedSessionUuid);
  const select = useCallback(
    (response: TelegramSessionListResponse) => activeSessionOf(response, selectedUuid),
    [selectedUuid],
  );
  const scopeKey = useScopeKeyOptional();
  const { data } = useQuery({
    ...telegramSessionsQueryOptions(scopeKey),
    enabled: false,
    select,
  });
  return data ?? null;
}

/** Connected == at least one account is running. */
export function useIsTelegramConnected(): boolean {
  return useActiveTelegramSession() !== null;
}

/**
 * A session request is in flight — the list being (re)fetched, or one of the
 * mutations running. Half of the old store-wide `isLoading`; the other half is
 * the flow store's `isSubmitting` (see `useIsTelegramLoading`).
 */
export function useIsTelegramSessionsBusy(): boolean {
  const isFetching = useCachedSessionList().isFetching;
  const mutating = useIsMutating({ mutationKey: telegramSessionMutationKey });
  return isFetching || mutating > 0;
}

export function useActivateTelegramSession() {
  return useMutation({
    mutationKey: [...telegramSessionMutationKey, "activate"],
    mutationFn: (uuid: string) => activateTelegramSession(uuid),
  });
}

export function useDisconnectTelegramSession() {
  return useMutation({
    mutationKey: [...telegramSessionMutationKey, "disconnect"],
    mutationFn: (uuid: string) => disconnectTelegramSession(uuid),
  });
}

export function useDeleteTelegramSession() {
  return useMutation({
    mutationKey: [...telegramSessionMutationKey, "delete"],
    mutationFn: (uuid: string) => deleteTelegramSession(uuid),
  });
}
