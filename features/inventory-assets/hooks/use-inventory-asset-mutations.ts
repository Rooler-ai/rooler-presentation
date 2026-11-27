"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  inventoryAssetsCreateCompanyInventoryAsset,
  inventoryAssetsDeleteCompanyInventoryAsset,
  inventoryAssetsUpdateCompanyInventoryAsset,
} from "@/shared/api/generated/inventory-assets/inventory-assets";
import type { InventoryAssetCreate, InventoryAssetUpdate } from "@/shared/api/generated/models";

import { inventoryAssetKeys } from "../api/query-keys";

const useInvalidateInventoryAssets = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: inventoryAssetKeys.all(scopeKey) });
};

export function useCreateInventoryAssetMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: (data: InventoryAssetCreate) => inventoryAssetsCreateCompanyInventoryAsset(data),
    onSuccess: invalidate,
  });
}

export function useUpdateInventoryAssetMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: InventoryAssetUpdate }) =>
      inventoryAssetsUpdateCompanyInventoryAsset(uuid, data),
    onSuccess: invalidate,
  });
}

export function useDeleteInventoryAssetMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: (uuid: string) => inventoryAssetsDeleteCompanyInventoryAsset(uuid),
    onSuccess: invalidate,
  });
}
