"use client";

import { useQuery } from "@tanstack/react-query";

import { createQueryKeys } from "@/shared/api/create-query-keys";
import { assetTypesListCompanyAssetTypes } from "@/shared/api/generated/asset-types/asset-types";
import { useScopeKey } from "@/shared/tenancy";

/*
 * The asset-types feature's key shape (`createQueryKeys("asset-types")`),
 * rebuilt here rather than imported — a feature may not import a feature —
 * so that feature's writes (a type added, renamed, retired) sweep this read
 * as well: the two share the `["asset-types", scope]` prefix on purpose.
 */
const assetTypeKeys = createQueryKeys("asset-types");

/** The organization's active asset types — the landing's rows, zero assets or not. */
export function useInventoryAssetTypesQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: assetTypeKeys.list(scopeKey, { include_inactive: false }),
    queryFn: () => assetTypesListCompanyAssetTypes(),
    enabled: Boolean(scopeKey),
  });
}
