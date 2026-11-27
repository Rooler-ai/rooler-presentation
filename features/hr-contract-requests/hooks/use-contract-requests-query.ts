"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { hrContractRequestsListContractRequests } from "@/shared/api/generated/hr-contract-requests/hr-contract-requests";
import { hrOffboardingTemplatesListOffboardingTemplatesRoute } from "@/shared/api/generated/hr-offboarding-templates/hr-offboarding-templates";
import type {
  ContractRequestRead,
  HrContractRequestsListContractRequestsParams,
} from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { useScopeKey } from "@/shared/tenancy";

import { contractRequestKeys } from "../api/query-keys";

/** List params minus the cursor field the hook manages itself. */
export type ContractRequestsQueryParams = Omit<
  HrContractRequestsListContractRequestsParams,
  "page"
>;

/** `filters` for the requests still waiting on a decision. */
export const PENDING_FILTER = JSON.stringify({ status: { $eq: "pending" } });

/**
 * Drivers' and owners' contract requests, newest first, flattened into rows.
 * Paged by `page` / `limit` until `meta.total`. The backend lists only the
 * contract kinds the viewer may read.
 */
export const useInfiniteContractRequestsQuery = (params: ContractRequestsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: contractRequestKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      hrContractRequestsListContractRequests({ ...params, limit, page: pageParam as number }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: ContractRequestRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows };
};

/** How many requests wait on a decision — the Requests tab's badge. */
export const usePendingContractRequestsCountQuery = (enabled = true) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: contractRequestKeys.pendingCount(scopeKey),
    queryFn: () => hrContractRequestsListContractRequests({ filters: PENDING_FILTER, limit: 1 }),
    enabled: Boolean(scopeKey) && enabled,
    select: (page) => page.meta.total,
  });
};

/**
 * Active offboarding templates, for a driver termination's approval. No
 * templates entity exists to share (the leave-requests slice reads them the
 * same way); needs `offboarding_template:read`.
 */
export const useOffboardingTemplatesQuery = (enabled = true) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: contractRequestKeys.offboardingTemplates(scopeKey),
    queryFn: () => hrOffboardingTemplatesListOffboardingTemplatesRoute({ limit: 100 }),
    enabled: Boolean(scopeKey) && enabled,
    select: (page) => (page.items ?? []).filter((template) => template.is_active),
  });
};
