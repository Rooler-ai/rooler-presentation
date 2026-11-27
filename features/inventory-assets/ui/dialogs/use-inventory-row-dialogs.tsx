"use client";

import { useCallback, useState, type ReactNode } from "react";

import type { InventoryAssetRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { useDeleteInventoryAssetMutation } from "../../hooks/use-inventory-asset-mutations";
import { InventoryAssetFormDialog } from "../inventory-asset-form-dialog";

/**
 * A row's ✎ and 🗑 — the edit dialog and the delete confirmation — with the
 * permission gates: `onEdit` / `onDelete` are undefined for a viewer who may
 * not, so the columns draw no pill. Mount `dialogs` once beside the grid.
 */
export function useInventoryRowDialogs(
  options: {
    /** After a delete — the asset page leaves for the type page. */
    onDeleted?: (asset: InventoryAssetRead) => void;
  } = {},
): {
  onEdit: ((asset: InventoryAssetRead) => void) | undefined;
  onDelete: ((asset: InventoryAssetRead) => void) | undefined;
  dialogs: ReactNode;
} {
  const canUpdate = useCan(PERMISSIONS.INVENTORY_ASSET_UPDATE);
  const canDelete = useCan(PERMISSIONS.INVENTORY_ASSET_DELETE);
  const [editingAsset, setEditingAsset] = useState<InventoryAssetRead | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deletingAsset, setDeletingAsset] = useState<InventoryAssetRead | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteMutation = useDeleteInventoryAssetMutation();
  // Stable: the columns' memo lists them, and a fresh function each render
  // would rebuild the grid's column model on every keystroke.
  const openEdit = useCallback((asset: InventoryAssetRead) => {
    setEditingAsset(asset);
    setEditOpen(true);
  }, []);
  const openDelete = useCallback((asset: InventoryAssetRead) => {
    setDeletingAsset(asset);
    setDeleteOpen(true);
  }, []);

  const handleDeleteConfirm = () => {
    if (!deletingAsset) return;
    deleteMutation.mutate(deletingAsset.uuid, {
      onSuccess: () => {
        showSuccessToast(`Deleted "${deletingAsset.name}"`);
        setDeleteOpen(false);
        options.onDeleted?.(deletingAsset);
      },
      onError: (error) => showApiErrorToast(error, "Couldn't delete the asset"),
    });
  };

  const dialogs = (
    <>
      <InventoryAssetFormDialog open={editOpen} onOpenChange={setEditOpen} asset={editingAsset} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        contentClassName="sm:max-w-sm"
        title={`Delete "${deletingAsset?.name}"?`}
        description="This removes the asset from inventory. This can't be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        variant="default"
        isPending={deleteMutation.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );

  return {
    onEdit: canUpdate ? openEdit : undefined,
    onDelete: canDelete ? openDelete : undefined,
    dialogs,
  };
}
