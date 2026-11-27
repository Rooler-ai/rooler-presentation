"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  inventoryAssetsAssignInventoryAsset,
  inventoryAssetsChangeResponsibleDriver,
  inventoryAssetsMoveInventoryAsset,
  inventoryAssetsReturnInventoryAsset,
  inventoryAssetsSendInventoryAssetForSignature,
  inventoryAssetsSetInventoryAssetStatus,
} from "@/shared/api/generated/inventory-assets/inventory-assets";
import type {
  AssetAssign,
  AssetMove,
  AssetReturn,
  AssetSendSignature,
  AssetStatusSet,
  ChangeDriver,
} from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { inventoryAssetKeys } from "../api/query-keys";

/*
 * The moves of an asset (the inventory API of 2026-11-09). Each answers the
 * fresh asset (or the history row) and sweeps the feature's whole cache:
 * the lists of every page, the per-type figures and the asset's history all
 * change with one give-out. Errors are the caller's to show
 * (`showApiErrorToast`): the backend's 409 / 400 sentences name the rule
 * ("only an in-stock asset can be assigned", "a lost asset needs a note").
 */

const useInvalidateInventoryAssets = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: inventoryAssetKeys.all(scopeKey) });
};

/** `POST …/{uuid}/assign` — give an in-stock asset out to a truck or trailer. */
export function useAssignInventoryAssetMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: AssetAssign }) =>
      inventoryAssetsAssignInventoryAsset(uuid, body),
    onSuccess: invalidate,
  });
}

/** `POST …/{uuid}/move` — unit to unit in one step (`outcome: moved`). */
export function useMoveInventoryAssetMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: AssetMove }) =>
      inventoryAssetsMoveInventoryAsset(uuid, body),
    onSuccess: invalidate,
  });
}

/** `POST …/{uuid}/return` — back to a warehouse, or `lost` (retired, note required). */
export function useReturnInventoryAssetMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: AssetReturn }) =>
      inventoryAssetsReturnInventoryAsset(uuid, body),
    onSuccess: invalidate,
  });
}

/** `POST …/{uuid}/status` — in stock / in repair / retired by hand; never while out. */
export function useSetInventoryAssetStatusMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: AssetStatusSet }) =>
      inventoryAssetsSetInventoryAssetStatus(uuid, body),
    onSuccess: invalidate,
  });
}

/**
 * `POST …/{uuid}/send-for-signature` — ask the responsible driver to e-sign
 * the receipt (`kind: receipt`, after an assign) or the return form
 * (`kind: return`); only for types with `requires_signature`. Never
 * automatic, never blocking; answers the history row that now waits.
 */
export function useSendInventoryAssetForSignatureMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: AssetSendSignature }) =>
      inventoryAssetsSendInventoryAssetForSignature(uuid, body),
    onSuccess: invalidate,
  });
}

/**
 * `POST /inventory-assets/change-driver` — every in-use asset on the unit that
 * names someone else now names the driver seated on it (or the one given);
 * each is a dated hand-over in the history.
 */
export function useChangeInventoryDriverMutation() {
  const invalidate = useInvalidateInventoryAssets();
  return useMutation({
    mutationFn: (body: ChangeDriver) => inventoryAssetsChangeResponsibleDriver(body),
    onSuccess: invalidate,
  });
}
