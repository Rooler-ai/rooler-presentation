"use client";

import React from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal } from "lucide-react";

import { companyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";

import { formatLongDate } from "@/entities/safety/lib/dates";

import { formatInspectionMoney, formatLocation } from "../../lib/format";
import {
  getInspectionFrequencyLabel,
  getInspectionTypeLabel,
  type InspectionRow,
} from "../../model";

/** Plain text cell with the app-wide "—" empty fallback. */
const textCell = (value: string | null | undefined) => (
  <span className="truncate text-sm">{value?.trim() ? value : "—"}</span>
);

export interface InspectionColumnActions {
  isMutating: boolean;
  /** RBAC — `inspection:update`; hides the Edit item. */
  canUpdate: boolean;
  /** RBAC — `inspection:delete`; hides the Delete item. */
  canDelete: boolean;
  onOpen: (row: InspectionRow) => void;
  onEdit: (row: InspectionRow) => void;
  onDelete: (row: InspectionRow) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export const getInspectionColumns = ({
  isMutating,
  canUpdate,
  canDelete,
  onOpen,
  onEdit,
  onDelete,
  showCompany = false,
}: InspectionColumnActions): ColumnDef<InspectionRow>[] => [
  {
    id: "reportNumber",
    accessorKey: "reportNumber",
    enableHiding: false,
    header: "Report Number",
    cell: ({ row }) => (
      <button
        type="button"
        onClick={() => onOpen(row.original)}
        // The inspection is what this table is about, so its number is the
        // click target rather than a blue link beside it — the same treatment
        // the trucks and work-order lists use.
        className="block min-w-0 cursor-pointer truncate pr-2 text-left text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
      >
        {row.original.reportNumber ?? "Open"}
      </button>
    ),
    size: 180,
    minSize: 150,
  },
  ...(showCompany ? [companyColumn<InspectionRow>((row) => row.company)] : []),
  {
    id: "firstDriver",
    accessorKey: "firstDriver",
    header: "First Driver",
    cell: ({ row }) => textCell(row.original.firstDriver),
    size: 200,
    minSize: 160,
  },
  {
    id: "secondDriver",
    accessorKey: "secondDriver",
    header: "Second Driver",
    cell: ({ row }) => textCell(row.original.secondDriver),
    size: 200,
    minSize: 160,
  },
  {
    id: "truck",
    accessorKey: "truck",
    header: "Truck",
    cell: ({ row }) => textCell(row.original.truck),
    size: 140,
    minSize: 120,
  },
  {
    id: "trailer",
    accessorKey: "trailer",
    header: "Trailer",
    cell: ({ row }) => textCell(row.original.trailer),
    size: 140,
    minSize: 120,
  },
  {
    id: "load",
    accessorKey: "load",
    header: "Load",
    cell: ({ row }) => textCell(row.original.load),
    size: 140,
    minSize: 120,
  },
  {
    id: "type",
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => (
      <span className="truncate text-sm">{getInspectionTypeLabel(row.original.type)}</span>
    ),
    size: 160,
    minSize: 130,
  },
  {
    id: "frequency",
    accessorKey: "frequency",
    header: "Frequency",
    cell: ({ row }) =>
      textCell(row.original.frequency ? getInspectionFrequencyLabel(row.original.frequency) : null),
    size: 140,
    minSize: 110,
  },
  {
    id: "inspectionDate",
    accessorKey: "inspectionDate",
    header: "Inspection Date",
    cell: ({ row }) => (
      <span className="text-sm">{formatLongDate(row.original.inspectionDate) || "—"}</span>
    ),
    size: 160,
    minSize: 140,
  },
  {
    id: "dueDate",
    accessorKey: "dueDate",
    header: "Due Date",
    cell: ({ row }) => (
      <span className="text-sm">{formatLongDate(row.original.dueDate) || "—"}</span>
    ),
    size: 150,
    minSize: 130,
  },
  {
    id: "expires",
    accessorKey: "expires",
    header: "Expires",
    cell: ({ row }) => (
      <span className="text-sm">{formatLongDate(row.original.expires) || "—"}</span>
    ),
    size: 150,
    minSize: 130,
  },
  {
    id: "location",
    accessorKey: "city",
    header: "Location",
    cell: ({ row }) => (
      <span className="truncate text-sm">
        {formatLocation(row.original.city, row.original.state)}
      </span>
    ),
    size: 200,
    minSize: 160,
  },
  {
    id: "total",
    accessorKey: "total",
    header: "Total",
    cell: ({ row }) => (
      <span className="text-sm font-medium">{formatInspectionMoney(row.original.total)}</span>
    ),
    size: 140,
    minSize: 110,
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) =>
      // No permitted action — no menu, rather than an empty one.
      canUpdate || canDelete ? (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-label-secondary"
                disabled={isMutating}
                aria-label="Row actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {canUpdate ? (
                <DropdownMenuItem onSelect={() => onEdit(row.original)}>
                  <IconEdit02 className="mr-2 size-3.5" /> Edit
                </DropdownMenuItem>
              ) : null}
              {canDelete ? (
                <>
                  {canUpdate ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => onDelete(row.original)}
                  >
                    <IconTrash01 className="mr-2 size-3.5" /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null,
    size: 56,
    minSize: 56,
    enableSorting: false,
    enableHiding: false,
  },
];
