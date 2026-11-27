"use client";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { useScopeKey } from "@/shared/tenancy";

import { memberEntityApi } from "../api/requests";
import { memberEntityKeys } from "../api/query-keys";

export interface MemberInvitationsQueryParams {
  /** Matches the invited email. */
  search?: string;
  /** Querykit `filters` JSON, e.g. `{"status":{"$eq":"pending"}}`. */
  filters?: string;
  sort?: string;
  /** `false` parks the read — e.g. for a viewer without `member:create`. */
  enabled?: boolean;
}

const PAGE_LIMIT = 50;

/**
 * Infinite page of the organization's invitations (`GET /core/members/invitations`,
 * BAC-453). Every invitation whatever `?company=` says — `useScopeKey()` is the
 * cache key only, never a filter value.
 */
export function useInfiniteMemberInvitationsQuery({
  enabled = true,
  ...params
}: MemberInvitationsQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: memberEntityKeys.invitationList(scopeKey, { ...params, _infinite: true }),
    queryFn: (page) =>
      memberEntityApi.invitations({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: enabled && Boolean(scopeKey),
  });
}
