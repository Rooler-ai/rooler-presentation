"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Pause, Pencil, Play, Trash2 } from "lucide-react";

import { companyColumn } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { formatMoney } from "@/shared/lib/format";
import { DriverCut } from "@/shared/api/generated/models";
import type { AccessorialPolicyRead } from "@/shared/api/generated/models";

import { DRIVER_CUT_LABELS } from "../model/labels";

export interface AccessorialPolicyColumnActions {
  isMutating: boolean;
  /** `accessorial_policy:update` — Edit / Activate / Deactivate. */
  canUpdate: boolean;
  /** `accessorial_policy:delete` — Delete. */
  canDelete: boolean;
  onEdit: (row: AccessorialPolicyRead) => void;
  onToggleActive: (row: AccessorialPolicyRead, isActive: boolean) => void;
  onDelete: (row: AccessorialPolicyRead) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export function getAccessorialPolicyColumns({
  isMutating,
  canUpdate,
  canDelete,
  onEdit,
  onToggleActive,
  onDelete,
  showCompany,
}: AccessorialPolicyColumnActions): ColumnDef<AccessorialPolicyRead>[] {
  const columns: ColumnDef<AccessorialPolicyRead>[] = [
    {
      id: "financial_type",
      accessorFn: (row) => row.financial_type.name,
      header: "Accessorial",
      cell: ({ row }) => <span className="font-medium">{row.original.financial_type.name}</span>,
      size: 200,
      minSize: 150,
      enableHiding: false,
    },
    ...(showCompany ? [companyColumn<AccessorialPolicyRead>((row) => row.company)] : []),
    {
      id: "driver_cut",
      accessorKey: "driver_cut",
      header: "Driver gets",
      cell: ({ row }) => {
        const { driver_cut, cut_value } = row.original;
        return driver_cut === DriverCut.fixed_amount && cut_value
          ? `${DRIVER_CUT_LABELS[driver_cut]} (${formatMoney(cut_value)})`
          : DRIVER_CUT_LABELS[driver_cut];
      },
      size: 220,
      minSize: 160,
    },
    {
      id: "adds_to_rate",
      accessorKey: "adds_to_rate",
      header: "Bills to broker",
      cell: ({ row }) => (row.original.adds_to_rate ? "Yes" : "No"),
      size: 130,
      minSize: 110,
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: "Notes",
      cell: ({ row }) => (
        <span className="line-clamp-1 text-muted-foreground">{row.original.notes || "—"}</span>
      ),
      size: 260,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "is_active",
      accessorKey: "is_active",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.is_active ? "default" : "outline"}>
          {row.original.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
      size: 100,
      minSize: 90,
    },
  ];

  if (canUpdate || canDelete) {
    columns.push({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                disabled={isMutating}
                aria-label="Row actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {canUpdate ? (
                <>
                  <DropdownMenuItem onSelect={() => onEdit(row.original)}>
                    <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => onToggleActive(row.original, !row.original.is_active)}
                  >
                    {row.original.is_active ? (
                      <>
                        <Pause className="mr-2 h-3.5 w-3.5" /> Deactivate
                      </>
                    ) : (
                      <>
                        <Play className="mr-2 h-3.5 w-3.5" /> Activate
                      </>
                    )}
                  </DropdownMenuItem>
                </>
              ) : null}
              {canUpdate && canDelete ? <DropdownMenuSeparator /> : null}
              {canDelete ? (
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => onDelete(row.original)}
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    });
  }

  return columns;
}
