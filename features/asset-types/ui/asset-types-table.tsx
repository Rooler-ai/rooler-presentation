"use client";

import React, { useCallback, useMemo, useState } from "react";
import { CirclePlus, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataGridTable, RowActionButtons, type RowAction } from "@/shared/ui/data-grid-table";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { AssetTypeRead } from "@/shared/api/generated/models";

import { useAssetTypesQuery } from "../hooks/use-asset-types-query";
import { useDeleteAssetTypeMutation } from "../hooks/use-asset-type-mutations";
import { getAssetTypeColumns } from "./asset-types-columns";
import { AssetTypeFormDialog } from "./asset-type-form-dialog";

/**
 * Asset-type catalogue — the lookup Inventory Assets are categorized under
 * (GPS tracker, reefer unit, tires…), each scoped to trucks, trailers, or
 * both. The catalogue is the organization's, shared by its companies (since
 * 2026-11-05; an asset picks its company when it is added). The endpoint has no query-config envelope or pagination — the full
 * list (inactive included, so a type can be switched back on) loads at once
 * and sorts client-side, `display_order` being the unsorted default.
 */
export function AssetTypesTable() {
  const { data: assetTypes, isLoading } = useAssetTypesQuery({ include_inactive: true });
  const deleteMutation = useDeleteAssetTypeMutation();

  const [dialog, setDialog] = useState<{ open: boolean; type: AssetTypeRead | null }>({
    open: false,
    type: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<AssetTypeRead | null>(null);
  const canCreate = useCan(PERMISSIONS.INVENTORY_ASSET_CREATE);
  const canUpdate = useCan(PERMISSIONS.INVENTORY_ASSET_UPDATE);
  const canDelete = useCan(PERMISSIONS.INVENTORY_ASSET_DELETE);

  const openForm = useCallback((type: AssetTypeRead | null) => setDialog({ open: true, type }), []);

  const columns = useMemo(() => getAssetTypeColumns(), []);

  const rowActions = useCallback(
    (row: AssetTypeRead): RowAction[] => [
      ...(canUpdate
        ? [
            {
              label: `Edit ${row.name}`,
              icon: <Pencil className="h-4 w-4" />,
              onSelect: () => openForm(row),
            },
          ]
        : []),
      ...(canDelete
        ? [
            {
              label: `Delete ${row.name}`,
              icon: <Trash2 className="h-4 w-4" />,
              destructive: true,
              disabled: deleteMutation.isPending,
              onSelect: () => setDeleteTarget(row),
            },
          ]
        : []),
    ],
    [canUpdate, canDelete, deleteMutation.isPending, openForm],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        showToolbarSort
        toolbarSortAlign="end"
        tableId="asset-types"
        autoHeight
        columns={columns}
        data={assetTypes ?? []}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        sortUnsortedData={(data) => [...data].sort((a, b) => a.display_order - b.display_order)}
        renderRowActions={
          canUpdate || canDelete
            ? (row) => <RowActionButtons actions={rowActions(row)} />
            : undefined
        }
        renderToolbarAfterSettings={
          canCreate ? (
            <Button className="h-8" onClick={() => openForm(null)}>
              <CirclePlus className="mr-2 h-4 w-4" /> New asset type
            </Button>
          ) : undefined
        }
      />

      <AssetTypeFormDialog
        key={dialog.type?.uuid ?? "create"}
        assetType={dialog.type}
        open={dialog.open}
        onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete "${deleteTarget?.name}"?`}
        description="Inventory assets already using this type keep their reference — it just won't be offered for new ones."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default React.memo(AssetTypesTable);
