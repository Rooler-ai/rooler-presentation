"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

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
import type { FinancialTypeRead } from "@/shared/api/generated/models";

import { FinancialTypeCategoryBadge } from "./financial-type-category-badge";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

export interface FinancialTypeColumnActions {
  isMutating: boolean;
  /** RBAC `financial_type:update` / `:delete` — computed by the table. */
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (row: FinancialTypeRead) => void;
  onDelete: (row: FinancialTypeRead) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export function getFinancialTypeColumns({
  isMutating,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
  showCompany,
}: FinancialTypeColumnActions): ColumnDef<FinancialTypeRead>[] {
  const showMenu = canUpdate || canDelete;
  return [
    {
      id: "name",
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{row.original.name}</span>
          {row.original.is_system ? (
            <Badge variant="outline" className="shrink-0 border-line text-label-tertiary">
              System
            </Badge>
          ) : null}
        </div>
      ),
      size: 240,
      minSize: 160,
      enableHiding: false,
    },
    // A global system type has no company — it reads "Organization", not "Unassigned".
    ...(showCompany
      ? [companyColumn<FinancialTypeRead>((row) => row.company, { empty: "organization" })]
      : []),
    {
      id: "category",
      accessorKey: "category",
      header: "Category",
      cell: ({ row }) => <FinancialTypeCategoryBadge category={row.original.category} />,
      size: 140,
      minSize: 120,
    },
    {
      id: "description",
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => (
        <span className="line-clamp-1 text-muted-foreground">{dash(row.original.description)}</span>
      ),
      size: 320,
      minSize: 200,
      enableSorting: false,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      // System types are backend-owned: no edit, no delete, so the row menu is
      // dropped entirely rather than opening onto disabled items.
      cell: ({ row }) =>
        row.original.is_system || !showMenu ? null : (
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
                  <DropdownMenuItem onSelect={() => onEdit(row.original)}>
                    <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                  </DropdownMenuItem>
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
