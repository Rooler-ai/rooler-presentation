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
import { formatMoney, titleCase } from "@/shared/lib/format";
import type { ChargeTariffRead } from "@/shared/api/generated/models";

export interface ChargeTariffColumnActions {
  isMutating: boolean;
  /** RBAC `charge_tariff:update` / `:delete` — computed by the table. */
  canUpdate: boolean;
  canDelete: boolean;
  onOpen: (row: ChargeTariffRead) => void;
  onEdit: (row: ChargeTariffRead) => void;
  onToggleActive: (row: ChargeTariffRead, isActive: boolean) => void;
  onDelete: (row: ChargeTariffRead) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export function getChargeTariffColumns({
  isMutating,
  canUpdate,
  canDelete,
  onOpen,
  onEdit,
  onToggleActive,
  onDelete,
  showCompany,
}: ChargeTariffColumnActions): ColumnDef<ChargeTariffRead>[] {
  return [
    {
      id: "financial_type",
      accessorFn: (row) => row.financial_type.name,
      header: "Name",
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto justify-start p-0 text-sm font-medium"
          onClick={() => onOpen(row.original)}
        >
          {row.original.financial_type.name}
        </Button>
      ),
      size: 220,
      minSize: 160,
      enableHiding: false,
    },
    ...(showCompany ? [companyColumn<ChargeTariffRead>((row) => row.company)] : []),
    {
      id: "period",
      accessorKey: "period",
      header: "Period",
      cell: ({ row }) => titleCase(row.original.period),
      size: 110,
      minSize: 90,
    },
    {
      id: "amount",
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatMoney(row.original.amount)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "terms",
      header: "Terms",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">{row.original.terms.length}</span>
      ),
      size: 90,
      minSize: 80,
      enableSorting: false,
    },
    {
      id: "enrollment_count",
      accessorKey: "enrollment_count",
      header: "Enrolled",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">
          {row.original.enrollment_count ?? 0}
        </span>
      ),
      size: 100,
      minSize: 90,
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
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        !canUpdate && !canDelete ? null : (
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
                {canDelete ? (
                  <>
                    {canUpdate ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={() => onDelete(row.original)}
                    >
                      <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
