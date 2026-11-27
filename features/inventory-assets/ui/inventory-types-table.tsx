"use client";

import { useMemo, useState } from "react";

import { formatMoney } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ExpandableSearch, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import { IconDownload01, IconPlus } from "@/shared/ui/icons";

import { useInventoryAssetTypesQuery } from "../hooks/use-asset-types-query";
import { useInventoryTypeSummaryQuery } from "../hooks/use-inventory-type-summary";
import {
  buildInventoryTypeRows,
  filterInventoryTypeRows,
  type InventoryTypeRow,
} from "../model/landing";
import { InventoryAssetFormDialog } from "./inventory-asset-form-dialog";

const Count = ({ value }: { value: number }) => <span className="tabular-nums">{value}</span>;

export interface InventoryTypesTableProps {
  /**
   * The row's Download pill (6611:146296): the type's assets as a file — the
   * `inventory_assets` export filtered to the type. Wired by the route
   * (`useTableExport`); absent for a viewer who may not export.
   */
  onExportType?: (assetTypeUuid: string) => void;
}

/** The frame's columns (6611:146296): Type · item · Assigned · No assigned · Value · Actions. */
const buildColumns = (
  onExportType: InventoryTypesTableProps["onExportType"],
): ColumnDef<InventoryTypeRow>[] => [
  {
    id: "name",
    accessorKey: "name",
    header: "Type",
    cell: ({ row }) => <span className="truncate font-medium">{row.original.name}</span>,
    size: 240,
    minSize: 160,
  },
  {
    id: "total",
    accessorKey: "total",
    header: "Items",
    cell: ({ row }) => <Count value={row.original.total} />,
    size: 140,
    minSize: 100,
  },
  {
    id: "inUse",
    accessorKey: "inUse",
    header: "Assigned",
    cell: ({ row }) => <Count value={row.original.inUse} />,
    size: 140,
    minSize: 100,
  },
  {
    id: "unassigned",
    accessorKey: "unassigned",
    header: "No assigned",
    cell: ({ row }) => <Count value={row.original.unassigned} />,
    size: 140,
    minSize: 110,
  },
  {
    id: "value",
    accessorKey: "value",
    header: "Value",
    cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.value)}</span>,
    size: 160,
    minSize: 120,
    meta: { grow: true },
  },
  ...(onExportType
    ? [
        {
          id: "actions",
          header: "Actions",
          cell: ({ row }) => (
            <div className="flex w-full items-center justify-end">
              <button
                type="button"
                className="flex size-[30px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-secondary text-label outline-none hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-ring"
                onClick={(event) => {
                  event.stopPropagation();
                  onExportType(row.original.uuid);
                }}
                aria-label={`Download the ${row.original.name} assets`}
                title="Download"
              >
                <IconDownload01 className="size-4" aria-hidden />
              </button>
            </div>
          ),
          // Wide enough for the header's grip and "Actions" (the frame's 100px
          // leaves no room for the app's header cell); fixed, because the rail's
          // resize edge is the table's own edge and could never be dragged.
          size: 124,
          minSize: 124,
          enableResizing: false,
          enableHiding: false,
          enableSorting: false,
          meta: { pinRight: true, disableUserPinLeft: true },
        } satisfies ColumnDef<InventoryTypeRow>,
      ]
    : []),
];

/**
 * Fleet › Inventory, the landing (Figma 6611:146296): one row per asset type
 * with how many pieces it has, how many are out on a unit, how many are not,
 * and what they are worth (`GET /inventory-assets/summary`), a row opens the
 * type's page; the search narrows the rows by name.
 */
export function InventoryTypesTable({ onExportType }: InventoryTypesTableProps = {}) {
  const router = useScopedRouter();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const canCreate = useCan(PERMISSIONS.INVENTORY_ASSET_CREATE);

  const types = useInventoryAssetTypesQuery();
  const summary = useInventoryTypeSummaryQuery();

  const rows = useMemo(
    () =>
      filterInventoryTypeRows(
        buildInventoryTypeRows(summary.data?.summaries ?? [], types.data ?? []),
        search,
      ),
    [summary.data, types.data, search],
  );
  const columns = useMemo(() => buildColumns(onExportType), [onExportType]);

  const isLoading = types.isLoading || summary.isLoading;
  const isError = types.isError || summary.isError;
  const retry = () => {
    void types.refetch();
    void summary.refetch();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="inventory-types"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        // An error shows as the empty state with Retry, never as a table of zeros.
        data={isError ? [] : rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        onRowClick={(row) => router.push(`/fleet/inventory/${row.uuid}`)}
        emptyState={
          isError ? (
            <span className="inline-flex items-center gap-3">
              Couldn’t load the inventory.
              <Button type="button" variant="outline" size="sm" onClick={retry}>
                Retry
              </Button>
            </span>
          ) : search ? (
            "No asset type matches the search."
          ) : (
            "No asset types yet — add them under Settings › Fleet › Asset Types."
          )
        }
        renderToolbarEnd={
          <ExpandableSearch
            value={search}
            onChange={setSearch}
            placeholder="Search asset types…"
            alwaysOpen
            className="w-[200px]"
          />
        }
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setCreateOpen(true)}
            >
              <IconPlus className="mr-1.5 size-4" aria-hidden />
              Add asset
            </Button>
          ) : undefined
        }
      />

      <InventoryAssetFormDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
