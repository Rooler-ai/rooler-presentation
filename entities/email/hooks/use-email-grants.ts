"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKeyOptional, type ScopeKey } from "@/shared/tenancy";
import { integrationsListConnections } from "@/shared/api/generated/integrations/integrations";
import { queryClient } from "@/shared/api/query-client";
import type {
  EmailGrantDeletedData,
  EmailGrantExpiredData,
  EmailGrantUpdatedData,
} from "@/shared/realtime/types";

import { toEmailGrant, type EmailGrant } from "../model/email-grant";
import { emailGrantKeys } from "../model/query-keys";

/**
 * Connected email accounts, held by TanStack Query. A mailbox is an ordinary
 * connection row (`owner_scope: user`, category `email`); the legacy
 * `/email/nylas/grants` list is no longer read.
 *
 * This replaced a 433-line Zustand store that mirrored the list to
 * localStorage, where the connected addresses outlived sign-out — only a
 * tenant switch reset it. Most of that file was never called: the OAuth
 * initiate/reauth/callback actions, `addGrant`, `deleteGrant` and the
 * by-email/by-provider getters had no consumers, so they are gone rather than
 * reimplemented. What remains is the list, one `hasConnectedEmail` check, and
 * the three realtime handlers.
 *
 * The list is keyed per scope: the endpoint answers for the companies the
 * request carries (`X-Company-IDs`, derived from the URL), and no request
 * goes out before an organization is in the URL.
 */

export type NylasEmailProvider = "google" | "microsoft";

export type { EmailGrant };

/** Stable identity so `?? EMPTY` doesn't hand out a new array each render. */
const EMPTY: EmailGrant[] = [];

const STALE_MS = 30_000;

/**
 * The one fetcher for this cache entry — every query on
 * `emailGrantKeys.list` must use it, or whichever resolves last decides the
 * shape everyone else reads.
 */
export const listEmailGrants = async (): Promise<EmailGrant[]> =>
  (await integrationsListConnections({ scope: "user", category: "email" })).items.map(toEmailGrant);

/**
 * The list. `EmailProvider` bootstraps it; the chat email section, the email
 * popover and the AR posting dialog ask for it themselves. All land on the
 * same per-scope cache entry.
 */
export function useEmailGrantsQuery(enabled = true) {
  const scopeKey = useScopeKeyOptional();

  return useQuery({
    queryKey: emailGrantKeys.list(scopeKey),
    queryFn: listEmailGrants,
    enabled: enabled && Boolean(scopeKey),
    staleTime: STALE_MS,
  });
}

/**
 * Read-only view — never starts a request. A live-board row showing which
 * account a load was mailed from must not pull the grant list on its own.
 * Never use it to decide "no account is connected": an empty result here only
 * means nobody fetched yet.
 */
function useCachedGrants() {
  const scopeKey = useScopeKeyOptional();

  return useQuery({
    queryKey: emailGrantKeys.list(scopeKey),
    queryFn: listEmailGrants,
    enabled: false,
  });
}

export function useEmailGrants(): EmailGrant[] {
  return useCachedGrants().data ?? EMPTY;
}

/**
 * Imperative fetch for the bootstrap, which needs the grants in hand before it
 * can fan out one thread request per account. `fetchQuery` so the caller still
 * gets the rejection its try/catch is written around.
 */
export function fetchEmailGrants(scopeKey: ScopeKey): Promise<EmailGrant[]> {
  return queryClient.fetchQuery({
    queryKey: emailGrantKeys.list(scopeKey),
    queryFn: listEmailGrants,
    staleTime: STALE_MS,
  });
}

/**
 * Replace one grant wherever it is cached; a no-op for a list that does not
 * hold it. Realtime events carry no company, so every company's list is
 * patched — a grant uuid only ever appears in its own.
 */
function patchGrant(grantUuid: string, next: EmailGrant): void {
  queryClient.setQueriesData<EmailGrant[]>({ queryKey: emailGrantKeys.root }, (previous) => {
    if (!previous?.some((grant) => grant.uuid === grantUuid)) return previous;
    return previous.map((grant) => (grant.uuid === grantUuid ? next : grant));
  });
}

/** `grant_updated` — the account was reauthenticated, or its state moved. */
export function applyEmailGrantUpdated(event: EmailGrantUpdatedData): void {
  patchGrant(event.grant_uuid, {
    uuid: event.grant_uuid,
    state: event.state,
    provider: event.provider,
    authenticated_email: event.authenticated_email,
  });
}

/** `grant_expired` — the account needs reconnecting. */
export function applyEmailGrantExpired(event: EmailGrantExpiredData): void {
  patchGrant(event.grant_uuid, {
    uuid: event.grant_uuid,
    state: "error",
    provider: event.provider,
    authenticated_email: event.authenticated_email,
  });
}

/** `grant_deleted` — the account was disconnected. */
export function applyEmailGrantDeleted(event: EmailGrantDeletedData): void {
  queryClient.setQueriesData<EmailGrant[]>({ queryKey: emailGrantKeys.root }, (previous) =>
    previous?.filter((grant) => grant.uuid !== event.grant_uuid),
  );
}
