"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { companyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import type { InventoryAssetRead } from "@/shared/api/generated/models";

import { formatAmount, formatDate } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

const installedOnLabel = (asset: InventoryAssetRead): string | null =>
  asset.truck?.truck_number || asset.trailer?.trailer_number || null;

const pillClass =
  "size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary hover:text-label";

const ActionsCell = ({
  asset,
  onEdit,
  onDelete,
}: {
  asset: InventoryAssetRead;
  onEdit?: (asset: InventoryAssetRead) => void;
  onDelete?: (asset: InventoryAssetRead) => void;
}) => (
  <div className="flex w-full items-center justify-end gap-2">
    {onEdit ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={pillClass}
        onClick={(event) => {
          event.stopPropagation();
          onEdit(asset);
        }}
        aria-label={`Edit ${asset.name}`}
        title="Edit"
      >
        <IconEdit02 className="size-4" aria-hidden />
      </Button>
    ) : null}
    {onDelete ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={pillClass}
        onClick={(event) => {
          event.stopPropagation();
          onDelete(asset);
        }}
        aria-label={`Delete ${asset.name}`}
        title="Delete"
      >
        <IconTrash01 className="size-4" aria-hidden />
      </Button>
    ) : null}
  </div>
);

export interface InventoryAssetColumnActions {
  onEdit?: (asset: InventoryAssetRead) => void;
  onDelete?: (asset: InventoryAssetRead) => void;
  /** Drop the "Installed on" column — the truck/trailer detail tab already scopes to it. */
  hideInstalledOn?: boolean;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export function getInventoryAssetColumns({
  onEdit,
  onDelete,
  hideInstalledOn = false,
  showCompany = false,
}: InventoryAssetColumnActions = {}): ColumnDef<InventoryAssetRead>[] {
  return [
    {
      id: "name",
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => <span className="truncate font-medium">{row.original.name}</span>,
      size: 220,
      minSize: 140,
    },
    ...(showCompany ? [companyColumn<InventoryAssetRead>((asset) => asset.company)] : []),
    {
      id: "asset_type",
      accessorFn: (asset) => asset.asset_type.name,
      header: "Asset type",
      cell: ({ row }) => <span className="truncate">{row.original.asset_type.name}</span>,
      size: 180,
      minSize: 120,
    },
    ...(hideInstalledOn
      ? []
      : [
          {
            id: "installed_on",
            header: "Installed on",
            cell: ({ row }) => {
              const label = installedOnLabel(row.original);
              return label ? <span className="truncate">{label}</span> : <Empty />;
            },
            size: 150,
            minSize: 110,
            enableSorting: false,
          } satisfies ColumnDef<InventoryAssetRead>,
        ]),
    {
      id: "amount",
      accessorFn: (asset) => (asset.amount ? Number(asset.amount) : null),
      header: "Amount",
      cell: ({ row }) => <span className="tabular-nums">{formatAmount(row.original.amount)}</span>,
      size: 130,
      minSize: 100,
    },
    {
      id: "reference",
      accessorKey: "reference",
      header: "Reference",
      cell: ({ row }) =>
        row.original.reference ? (
          <span className="truncate font-mono text-xs">{row.original.reference}</span>
        ) : (
          <Empty />
        ),
      size: 150,
      minSize: 110,
    },
    {
      id: "note",
      accessorKey: "note",
      header: "Note",
      cell: ({ row }) =>
        row.original.note ? (
          <span className="truncate text-label-secondary">{row.original.note}</span>
        ) : (
          <Empty />
        ),
      size: 220,
      minSize: 140,
      enableSorting: false,
      meta: { grow: true },
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Added",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{formatDate(row.original.created_at)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    ...(onEdit || onDelete
      ? [
          {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => (
              <ActionsCell asset={row.original} onEdit={onEdit} onDelete={onDelete} />
            ),
            size: 110,
            minSize: 100,
            enableHiding: false,
            enableSorting: false,
            meta: {
              pinRight: true,
              disableColumnReorder: true,
              disableUserPinLeft: true,
            },
          } satisfies ColumnDef<InventoryAssetRead>,
        ]
      : []),
  ];
}
