"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  assetTypesCreateCompanyAssetType,
  assetTypesDeleteCompanyAssetType,
  assetTypesUpdateCompanyAssetType,
} from "@/shared/api/generated/asset-types/asset-types";
import type { AssetTypeCreate, AssetTypeUpdate } from "@/shared/api/generated/models";

import { assetTypeKeys } from "../api/query-keys";

const useInvalidateAssetTypes = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: assetTypeKeys.all(scopeKey) });
};

export function useCreateAssetTypeMutation() {
  const invalidate = useInvalidateAssetTypes();
  return useMutation({
    mutationFn: (data: AssetTypeCreate) => assetTypesCreateCompanyAssetType(data),
    onSuccess: invalidate,
  });
}

export function useUpdateAssetTypeMutation() {
  const invalidate = useInvalidateAssetTypes();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: AssetTypeUpdate }) =>
      assetTypesUpdateCompanyAssetType(uuid, data),
    onSuccess: invalidate,
  });
}

/** Soft-delete — assets already referencing this type keep their reference. */
export function useDeleteAssetTypeMutation() {
  const invalidate = useInvalidateAssetTypes();
  return useMutation({
    mutationFn: (uuid: string) => assetTypesDeleteCompanyAssetType(uuid),
    onSuccess: invalidate,
  });
}
