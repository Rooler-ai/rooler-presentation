"use client";

import { useScopeKeyOptional } from "@/shared/tenancy";
import { useMe } from "../model/use-me";

/**
 * Namespace for a per-user UI preference kept in the browser (see
 * `useRememberedValue`). Two dimensions, both load-bearing:
 *
 * - user: several dispatchers share one workstation across shifts, so a bare
 *   key would hand one person's saved view to the next login (same reasoning
 *   as the sidebar's `sidebar:menu-settings:<uuid>`);
 * - scope (`<orgUuid>|all` / `<orgUuid>|a,b`): a remembered filter carries
 *   company-scoped uuids (dispatcher, driver), and restoring those under
 *   another selection would silently show an empty board — so an
 *   all-companies view is remembered apart from each per-company one.
 *
 * `null` until both are known (and outside `/[org]`) — callers skip
 * remembering while it is, rather than writing under a wrong key.
 */
export const usePreferenceScope = (): string | null => {
  const { user } = useMe();
  const scopeKey = useScopeKeyOptional();
  if (!user?.uuid || !scopeKey) return null;
  return `${user.uuid}:${scopeKey}`;
};
