/**
 * Telegram sessions (the connected accounts) in the TanStack Query cache.
 *
 * A Telegram account is an ordinary integrations connection now; its own verbs
 * live under `/integrations/connections/telegram/*`. The list is server state:
 * every account, running or stopped (`is_active` — a disconnected account
 * stays listed until it is removed). Several can run at once; which one the
 * messaging screens use is the client's choice
 * (`stores/telegram-selected-session.store.ts`).
 *
 * The cache entry under `telegramKeys.sessions(scopeKey)` is the only copy —
 * `queryClient` is cleared on logout and the organization-change reset drops
 * the whole `["telegram"]` prefix. The accounts are integrations connections
 * of the selected companies, so the entry is scoped: the hooks pass their
 * scope key, and the imperative half here reads it from the URL and the
 * cached context (`readScopeKeyFromLocation`), the same way the hooks do.
 *
 * This module is the non-React half (imperative reads + refresh) so the auth
 * flow store can use it without importing hooks; `hooks/use-telegram-sessions`
 * holds the hooks and mutations.
 */
import {
  integrationsDeleteConnection,
  integrationsTelegramActivate,
  integrationsTelegramDisconnect,
  integrationsTelegramSessions,
} from "@/shared/api/generated/integrations/integrations";
import type {
  TelegramSessionInfo,
  TelegramSessionListResponse,
} from "@/shared/api/generated/models";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { queryClient } from "@/shared/api/query-client";
import { readScopeKeyFromLocation } from "@/shared/tenancy";

import { telegramKeys } from "./query-keys";
import { useTelegramSelectedSessionStore } from "./stores/telegram-selected-session.store";

/** Stable identity so `sessions ?? EMPTY` doesn't hand out a new array each render. */
export const EMPTY_SESSIONS: TelegramSessionInfo[] = [];

export const telegramSessionsQueryOptions = (scopeKey: QueryScope) => ({
  queryKey: telegramKeys.sessions(scopeKey),
  queryFn: () => integrationsTelegramSessions(),
});

/**
 * Prefix every session mutation carries, so `useIsMutating` can answer "is a
 * session op in flight?" — the half of the old store-wide `isLoading` flag
 * that the query cache doesn't already track. A mutation key, so no scope.
 */
export const telegramSessionMutationKey = [...telegramKeys.root, "sessions", "mutation"] as const;

/**
 * The account the messaging screens use: the selected one while it is
 * running, otherwise the first running account. Null when none is running.
 */
export const activeSessionOf = (
  response: TelegramSessionListResponse | undefined,
  selectedUuid: string | null = null,
): TelegramSessionInfo | null => {
  const running = response?.sessions.filter((session) => session.is_active) ?? EMPTY_SESSIONS;
  return running.find((session) => session.uuid === selectedUuid) ?? running[0] ?? null;
};

const cachedSessionList = (): TelegramSessionListResponse | undefined =>
  queryClient.getQueryData<TelegramSessionListResponse>(
    telegramKeys.sessions(readScopeKeyFromLocation()),
  );

const readSelectedUuid = (): string | null => useTelegramSelectedSessionStore.getState().uuid;

/** Imperative reads for code outside React — the `getState()` replacements. */
export const readTelegramSessions = (): TelegramSessionInfo[] =>
  cachedSessionList()?.sessions ?? EMPTY_SESSIONS;

export const readActiveTelegramSession = (): TelegramSessionInfo | null =>
  activeSessionOf(cachedSessionList(), readSelectedUuid());

export const readIsTelegramConnected = (): boolean => readActiveTelegramSession() !== null;

/** Point the messaging screens at this account (it must be running to take effect). */
export const selectTelegramSession = (uuid: string): void => {
  useTelegramSelectedSessionStore.getState().select(uuid);
};

/**
 * Fetch the list and write it to the cache — the old `fetchSessions()`.
 * `staleTime: 0` because every caller (bootstrap, and each mutation that
 * changed the list server-side) wants the current truth, not the last minute's.
 */
export const refreshTelegramSessions = async (): Promise<TelegramSessionInfo[]> => {
  const response = await queryClient.fetchQuery({
    ...telegramSessionsQueryOptions(readScopeKeyFromLocation()),
    staleTime: 0,
  });
  return response.sessions;
};

/**
 * An account is an integrations connection too — its card and detail page
 * show the same running/stopped state. `integrationsKeys` lives in
 * features/integrations, which this feature cannot import, so its root is
 * repeated here.
 */
const invalidateAccountConnections = (): Promise<void> =>
  queryClient.invalidateQueries({ queryKey: ["integrations"] });

const patchSessionList = (
  update: (sessions: TelegramSessionInfo[]) => TelegramSessionInfo[],
): void => {
  queryClient.setQueryData<TelegramSessionListResponse>(
    telegramKeys.sessions(readScopeKeyFromLocation()),
    (previous) => {
      if (!previous) return previous;
      const sessions = update(previous.sessions);
      if (sessions === previous.sessions) return previous;
      return { ...previous, sessions, total: sessions.length };
    },
  );
};

/** Drop a removed account from the cached list right away, before the refetch lands. */
export const removeTelegramSessionFromCache = (uuid: string): void => {
  patchSessionList((sessions) =>
    sessions.some((session) => session.uuid === uuid)
      ? sessions.filter((session) => session.uuid !== uuid)
      : sessions,
  );
};

/** Show a disconnected account as stopped right away — its row stays. */
export const markTelegramSessionStopped = (uuid: string): void => {
  patchSessionList((sessions) =>
    sessions.some((session) => session.uuid === uuid && session.is_active)
      ? sessions.map((session) =>
          session.uuid === uuid ? { ...session, is_active: false } : session,
        )
      : sessions,
  );
};

/**
 * Use this account: start its client if it is stopped, then point the
 * messaging screens at it. A running account needs no request — starting it is
 * the only thing the endpoint does. Decided on a fresh list: a cached "running"
 * for an account that has since stopped would leave the click doing nothing.
 */
export const activateTelegramSession = async (uuid: string): Promise<void> => {
  const sessions = await refreshTelegramSessions();
  const session = sessions.find((candidate) => candidate.uuid === uuid);
  if (!session?.is_active) {
    await integrationsTelegramActivate({ session_uuid: uuid });
  }
  selectTelegramSession(uuid);
  await Promise.all([refreshTelegramSessions(), invalidateAccountConnections()]);
};

/** Stop one account's client. The others keep running; the row stays, as `disconnected`. */
export const disconnectTelegramSession = async (uuid: string): Promise<void> => {
  await integrationsTelegramDisconnect(uuid);
  markTelegramSessionStopped(uuid);
  await Promise.all([refreshTelegramSessions(), invalidateAccountConnections()]);
};

/** Remove the account for good — the generic connection delete. */
export const deleteTelegramSession = async (uuid: string): Promise<void> => {
  await integrationsDeleteConnection(uuid);
  removeTelegramSessionFromCache(uuid);
  await Promise.all([refreshTelegramSessions(), invalidateAccountConnections()]);
};
