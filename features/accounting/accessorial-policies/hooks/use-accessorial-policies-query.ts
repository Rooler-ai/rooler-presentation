"use client";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { accountingAccessorialPoliciesList } from "@/shared/api/generated/accounting-accessorial-policies/accounting-accessorial-policies";
import type { AccountingAccessorialPoliciesListParams } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { accessorialPolicyKeys } from "../api/query-keys";

/** List params minus the cursor field the hook manages itself. */
export type AccessorialPoliciesQueryParams = Omit<AccountingAccessorialPoliciesListParams, "page">;

/** Infinite accessorial-policies list over the unified `{ items, meta }` envelope. */
export const useInfiniteAccessorialPoliciesQuery = (
  params: AccessorialPoliciesQueryParams = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  return useInfiniteListQuery({
    queryKey: accessorialPolicyKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) => accountingAccessorialPoliciesList({ ...params, limit, page }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
};
