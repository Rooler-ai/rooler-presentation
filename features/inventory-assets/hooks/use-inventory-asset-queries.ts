"use client";

import { useQuery } from "@tanstack/react-query";

import {
  inventoryAssetsGetCompanyInventoryAsset,
  inventoryAssetsInventoryAssetHistory,
} from "@/shared/api/generated/inventory-assets/inventory-assets";
import { useScopeKey } from "@/shared/tenancy";

import { inventoryAssetKeys } from "../api/query-keys";

/** One asset (`GET /inventory-assets/{uuid}`); 404 outside the selection. */
export function useInventoryAssetQuery(assetUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inventoryAssetKeys.detail(scopeKey, assetUuid ?? "none"),
    queryFn: () => inventoryAssetsGetCompanyInventoryAsset(assetUuid ?? ""),
    enabled: Boolean(scopeKey) && Boolean(assetUuid),
  });
}

/**
 * The asset's stints, newest first: when it went out, on what, who was
 * responsible, how the stint ended (returned / lost / moved) and the e-sign
 * state of the receipt and the return form. `ended_on = null` is the current one.
 */
export function useInventoryAssetHistoryQuery(assetUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inventoryAssetKeys.history(scopeKey, assetUuid ?? "none"),
    queryFn: () => inventoryAssetsInventoryAssetHistory(assetUuid ?? ""),
    enabled: Boolean(scopeKey) && Boolean(assetUuid),
  });
}
