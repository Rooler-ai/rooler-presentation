"use client";

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/**
 * The caller's integration connections from `/api/v1/integrations/connections`,
 * plus a `hasProvider` matcher. Shared by the calendar picker and the
 * meeting-type select so a provider-backed option (Google Calendar, Outlook,
 * Zoom) is only offered when a connection for it actually exists — otherwise the
 * option is disabled. Both consumers share the same query key, so the
 * connections feed is fetched once and cached.
 */
export function useMeetingProvidersQuery(enabled: boolean) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: hrMeetingsKeys.connections(scopeKey),
    queryFn: () => hrMeetingsApi.listConnections(),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: 60_000,
  });

  /** True when a connection matches `test` on its provider key or display name. */
  const hasProvider = useCallback(
    (test: RegExp) =>
      (query.data?.items ?? []).some((c) =>
        test.test(`${c.provider_key} ${c.provider_display_name}`),
      ),
    [query.data],
  );

  return { ...query, hasProvider };
}
