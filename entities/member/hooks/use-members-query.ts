"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { memberEntityApi } from "../api/requests";
import { memberEntityKeys } from "../api/query-keys";

export interface MembersQueryParams {
  /** First / last name — the backend does not search emails. */
  search?: string;
  /** Querykit `filters` JSON, e.g. `{"role_obj.uuid":{"$eq":"…"}}`, `{"status":{"$in":[…]}}`. */
  filters?: string;
  sort?: string;
  /** `false` parks the read — e.g. a picker that is closed. */
  enabled?: boolean;
}

const PAGE_LIMIT = 50;

/**
 * Infinite page of the organization's members (`GET /core/users`): the members
 * table, and the fallback source of every user picker. Rows are every active
 * member of the organization regardless of `?company=` — `useScopeKey()` is
 * the cache key only, never a filter value.
 */
export function useInfiniteMembersQuery({ enabled = true, ...params }: MembersQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: memberEntityKeys.list(scopeKey, { ...params, _infinite: true }),
    queryFn: (page) =>
      memberEntityApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: enabled && Boolean(scopeKey),
  });
}
