"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { assetTypesListCompanyAssetTypes } from "@/shared/api/generated/asset-types/asset-types";
import type { AssetTypesListCompanyAssetTypesParams } from "@/shared/api/generated/models";

import { assetTypeKeys } from "../api/query-keys";

/** The company's installable asset types — unpaginated, so callers get the full list. */
export function useAssetTypesQuery(params?: AssetTypesListCompanyAssetTypesParams) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: assetTypeKeys.list(scopeKey, params ?? {}),
    queryFn: () => assetTypesListCompanyAssetTypes(params),
    enabled: Boolean(scopeKey),
  });
}
