"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Badge } from "@/shared/ui/components/badge";
import type { AssetTypeRead } from "@/shared/api/generated/models";

import { ASSET_VEHICLE_KIND_LABELS } from "../model/labels";

/**
 * Edit/delete live in the table's `renderRowActions` overlay, not a column.
 * No Company column: the catalogue is the organization's (`AssetTypeRead`
 * carries no `company`), the same under one company or several.
 */
export function getAssetTypeColumns(): ColumnDef<AssetTypeRead>[] {
  return [
    {
      id: "name",
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{row.original.name}</span>
          {!row.original.is_active ? (
            <Badge variant="outline" className="shrink-0 border-line text-label-tertiary">
              Inactive
            </Badge>
          ) : null}
        </div>
      ),
      size: 260,
      minSize: 160,
      enableHiding: false,
    },
    {
      id: "applies_to",
      accessorKey: "applies_to",
      header: "Applies to",
      cell: ({ row }) => (
        <Badge variant="outline" className="font-normal">
          {ASSET_VEHICLE_KIND_LABELS[row.original.applies_to]}
        </Badge>
      ),
      size: 160,
      minSize: 130,
    },
    {
      id: "display_order",
      accessorKey: "display_order",
      header: "Order",
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">{row.original.display_order}</span>
      ),
      size: 80,
      minSize: 70,
    },
  ];
}
