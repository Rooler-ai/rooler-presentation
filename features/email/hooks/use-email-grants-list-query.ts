"use client";

import { useQuery } from "@tanstack/react-query";

import { emailGrantKeys, isGrantStale, listEmailGrants, type EmailGrant } from "@/entities/email";
import { useScopeKeyOptional } from "@/shared/tenancy";

/**
 * The connected accounts, shaped for the AR posting dialog: which one to send
 * from, and which empty state to draw when there is none or all are expired.
 *
 * Same per-company key and same row shape as `useEmailGrantsQuery` in
 * `entities/email` — this is a `select` over that one cache entry, not a
 * second fetch. It used to key off `features/email`'s own `emailKeys.grants()`,
 * which happened to be the identical tuple while returning a differently-mapped
 * row, so whichever query resolved last decided what everyone else read.
 */
export function useEmailGrantsListQuery(options?: { enabled?: boolean }) {
  const scopeKey = useScopeKeyOptional();

  return useQuery({
    queryKey: emailGrantKeys.list(scopeKey),
    queryFn: listEmailGrants,
    enabled: (options?.enabled ?? true) && Boolean(scopeKey),
    staleTime: 30_000,
    select: (items: EmailGrant[]) => {
      const activeGrant = items.find((g) => !isGrantStale(g));
      return {
        grants: items,
        activeGrant,
        hasAnyGrant: items.length > 0,
        hasActiveGrant: Boolean(activeGrant),
        /** First grant for expired-account empty state */
        fallbackGrant: items[0],
      };
    },
  });
}
