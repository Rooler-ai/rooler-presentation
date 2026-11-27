import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { CellActions, companyColumn } from "@/shared/ui";

import {
  formatContactDate,
  getContactLocation,
  getContactName,
  getContactSubtype,
} from "../lib/format";
import { isOrgContact, type ContactRead } from "../model/types";

export interface ContactColumnActions {
  /** RBAC `contact:update` / `contact:delete` — computed by the table. */
  canUpdate: boolean;
  canDelete: boolean;
  /** Open the contact detail drawer — wired to the hover "Open" action. */
  onOpen: (contact: ContactRead) => void;
  /** Open the edit drawer — Actions menu "Edit". */
  onEdit: (contact: ContactRead) => void;
  /** Request deletion (opens the confirmation dialog) — Actions menu "Delete". */
  onDelete: (contact: ContactRead) => void;
  /**
   * The People tab under several companies: a Company column from the
   * contact's `company` block. Organization contacts are org-owned (no
   * company — "Organization"), and under one company every row is that
   * company's.
   */
  showCompany?: boolean;
}

export function getContactColumns(actions: ContactColumnActions): ColumnDef<ContactRead>[] {
  const { canUpdate, canDelete, showCompany = false } = actions;
  const actionsColumn: ColumnDef<ContactRead> = {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <div className="flex w-full justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground"
              aria-label="Row actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            {canUpdate ? (
              <DropdownMenuItem onSelect={() => actions.onEdit(row.original)}>
                <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
              </DropdownMenuItem>
            ) : null}
            {canDelete ? (
              <>
                {canUpdate ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => actions.onDelete(row.original)}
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
    meta: {
      disableColumnReorder: true,
      disableUserPinLeft: true,
    },
  };

  return [
    {
      id: "name",
      header: "Name",
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => {
        const subtype = getContactSubtype(row.original);
        return (
          <div className="group/cell relative flex w-full min-w-0 items-center pr-2">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">{getContactName(row.original)}</span>
              {subtype ? (
                <span className="truncate text-xs text-muted-foreground">{subtype}</span>
              ) : null}
            </div>
            <CellActions
              onOpen={() => actions.onOpen(row.original)}
              openAriaLabel="Open contact details"
            />
          </div>
        );
      },
      size: 240,
      minSize: 180,
      // Absorb leftover width here so the table fills the container while the
      // actions column stays compact.
      meta: { grow: true },
    },
    ...(showCompany
      ? [
          // An organization contact has no company — it reads "Organization".
          companyColumn<ContactRead>((c) => (isOrgContact(c) ? null : c.company), {
            empty: "organization",
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "email",
      header: "Email",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="block max-w-[260px] truncate text-sm text-muted-foreground">
          {row.original.email || "—"}
        </span>
      ),
      size: 240,
      minSize: 180,
    },
    {
      id: "phone",
      header: "Phone",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.phone || "—"}</span>
      ),
      size: 160,
      minSize: 130,
    },
    {
      id: "location",
      header: "Location",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{getContactLocation(row.original)}</span>
      ),
      size: 180,
      minSize: 140,
    },
    {
      id: "is_active",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => (
        <Badge variant={row.original.is_active === false ? "secondary" : "outline"}>
          {row.original.is_active === false ? "Inactive" : "Active"}
        </Badge>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "created_at",
      header: "Created At",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm">{formatContactDate(row.original.created_at)}</span>
      ),
      size: 150,
      minSize: 130,
    },
    // No update/delete permission → no row-actions menu at all.
    ...(canUpdate || canDelete ? [actionsColumn] : []),
  ];
}
