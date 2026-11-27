"use client";

import { useQuery } from "@tanstack/react-query";

import { companySelection, scopeHeader, useScopeKey } from "@/shared/tenancy";

import { appChatApi } from "../api/requests";
import { appChatKeys } from "../api/query-keys";

export interface ValidUsersQueryOptions {
  enabled?: boolean;
  /**
   * List the people of this ONE company (sent as the request's scope header)
   * instead of the page's whole selection — a channel's participants must all
   * be members of its company, so under several companies the new-chat screen
   * lists the picked company's people only. `null` / absent = the selection.
   */
  companyUuid?: string | null;
}

/** Company users who can be put in a channel — the "new chat" picker. */
export function useValidUsersQuery(
  search: string,
  { enabled = true, companyUuid = null }: ValidUsersQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const trimmed = search.trim();

  return useQuery({
    queryKey: appChatKeys.validUsers(scopeKey, trimmed, companyUuid),
    queryFn: () =>
      appChatApi.validUsers(
        { search: trimmed || undefined, limit: 50 },
        companyUuid ? { headers: scopeHeader(companySelection([companyUuid])) } : undefined,
      ),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: 60_000,
  });
}
