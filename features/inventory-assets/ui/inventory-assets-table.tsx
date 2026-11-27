"use client";

import { memo, useMemo, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

import { getApiErrorMessage } from "@/shared/lib";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  supportsFilter,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { inventoryAssetsInventoryAssetsQueryConfig } from "@/shared/api/generated/inventory-assets/inventory-assets";
import type { InventoryAssetRead } from "@/shared/api/generated/models";

import { useDeleteInventoryAssetMutation } from "../hooks/use-inventory-asset-mutations";
import { useInfiniteInventoryAssetsQuery } from "../hooks/use-inventory-assets-query";
import { InventoryAssetFormDialog } from "./inventory-asset-form-dialog";
import { getInventoryAssetColumns } from "./inventory-assets-columns";

/**
 * Querykit paths for the asset → truck / trailer relations. Same guarded
 * pattern as `FuelTransactionsTable`: the endpoint's `query-config` is the
 * only source of truth for which paths are actually filterable — a clause it
 * silently drops would return every truck's assets as one truck's.
 */
const INVENTORY_TRUCK_FILTER_FIELD = "truck.uuid";
const INVENTORY_TRAILER_FILTER_FIELD = "trailer.uuid";

export interface InventoryAssetsTableProps {
  /** Extra toolbar-end content — set in `app/`. */
  renderToolbarEnd?: ReactNode;
  /** Scope to one truck's assets (the truck detail page's Inventory tab). */
  truckUuid?: string;
  /** Scope to one trailer's assets. */
  trailerUuid?: string;
  /** Drop the toolbar, leaving a bare table, for hosts that embed the list as one section. */
  hideToolbar?: boolean;
  /** Size the grid to its rows instead of filling the host's height. */
  autoHeight?: boolean;
  /**
   * URL param the filter panel reads its rules from. Give each embedded table a
   * distinct key so a stale `?filters=` can't silently narrow all of them.
   */
  filtersParamKey?: string;
}

export function InventoryAssetsTable({
  renderToolbarEnd,
  truckUuid,
  trailerUuid,
  hideToolbar = false,
  autoHeight = true,
  filtersParamKey,
}: InventoryAssetsTableProps = {}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<InventoryAssetRead | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deletingAsset, setDeletingAsset] = useState<InventoryAssetRead | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "inventory-assets",
    inventoryAssetsInventoryAssetsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const scope = truckUuid
    ? {
        field: INVENTORY_TRUCK_FILTER_FIELD,
        uuid: truckUuid,
        noun: "truck",
        columnId: "installed_on",
      }
    : trailerUuid
      ? {
          field: INVENTORY_TRAILER_FILTER_FIELD,
          uuid: trailerUuid,
          noun: "trailer",
          columnId: "installed_on",
        }
      : null;
  const canFilterByScope = scope !== null && supportsFilter(queryConfig, scope.field, "$eq");
  const scopeFilter =
    scope && canFilterByScope ? JSON.stringify({ [scope.field]: { $eq: scope.uuid } }) : undefined;
  const filters = scope ? mergeFiltersJson(scopeFilter, panelFilters) : panelFilters;

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteInventoryAssetsQuery({
    filters,
    // Hold the request while scoped until the config confirms the owner's
    // path is filterable — otherwise keep it off rather than list every
    // truck's/trailer's assets as one vehicle's.
    enabled: !scope || canFilterByScope,
  });

  const deleteMutation = useDeleteInventoryAssetMutation();

  const canCreate = useCan(PERMISSIONS.INVENTORY_ASSET_CREATE);
  const canUpdate = useCan(PERMISSIONS.INVENTORY_ASSET_UPDATE);
  const canDelete = useCan(PERMISSIONS.INVENTORY_ASSET_DELETE);

  const hasScope = Boolean(scope);
  // A truck / trailer tab lists one unit's assets — one company's.
  const showCompany = useShowCompanyColumn() && !hasScope;
  const columns = useMemo(
    () =>
      getInventoryAssetColumns({
        hideInstalledOn: hasScope,
        showCompany,
        // The actions column only draws the handlers it is given.
        onEdit: canUpdate
          ? (asset) => {
              setEditingAsset(asset);
              setEditOpen(true);
            }
          : undefined,
        onDelete: canDelete
          ? (asset) => {
              setDeletingAsset(asset);
              setDeleteOpen(true);
            }
          : undefined,
      }),
    [hasScope, canUpdate, canDelete, showCompany],
  );

  const handleDeleteConfirm = () => {
    if (!deletingAsset) return;
    deleteMutation.mutate(deletingAsset.uuid, {
      onSuccess: () => {
        showSuccessToast(`Deleted "${deletingAsset.name}"`);
        setDeleteOpen(false);
      },
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to delete the asset")),
    });
  };

  if (scope && !isConfigLoading && !canFilterByScope) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Inventory assets cannot be listed per {scope.noun} yet.
      </p>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-col", hideToolbar ? "max-h-full" : "flex-1")}>
      <DataGridTable
        tableId={scope ? `inventory-assets-${scope.noun}` : "inventory-assets"}
        autoHeight={autoHeight}
        toolbarVariant={hideToolbar ? undefined : "bar"}
        compactLayout
        flushToolbar
        emptyState={scope ? `No inventory assets for this ${scope.noun}.` : undefined}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading || (Boolean(scope) && isConfigLoading)}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbar={hideToolbar ? () => null : undefined}
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={
          hideToolbar
            ? undefined
            : () => <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        }
        renderToolbarEnd={
          hideToolbar ? undefined : (
            <>
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
              {renderToolbarEnd}
            </>
          )
        }
        renderToolbarAfterSettings={
          hideToolbar || !canCreate ? undefined : (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="mr-1.5 size-4" />
              Add asset
            </Button>
          )
        }
        renderBeforeBody={
          hideToolbar ? undefined : (
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load inventory assets"
                onRetry={() => void refetchList()}
                isRetrying={isListFetching}
              />
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                open={filtersOpen}
              />
            </>
          )
        }
      />

      <InventoryAssetFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultTruckUuid={truckUuid}
      />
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
    </div>
  );
}

export default memo(InventoryAssetsTable);
