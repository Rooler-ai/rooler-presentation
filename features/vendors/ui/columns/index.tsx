import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { NameCell } from "./name-cell";
import { VendorStatusCell } from "./status-cell";
import type { VendorRow } from "@/entities/vendor";
import { formatVendorType } from "@/entities/vendor";
import type { VendorColumnActions } from "./types";

export function getVendorColumns(actions: VendorColumnActions): ColumnDef<VendorRow>[] {
  return [
    {
      id: "name",
      header: "Name",
      accessorKey: "name",
      cell: ({ row }) => <NameCell row={row} actions={actions} />,
      size: 260,
      minSize: 200,
      enableHiding: false,
    },
    {
      id: "vendorType",
      header: "Type",
      accessorKey: "vendorType",
      cell: ({ row }) => (
        <span className="text-sm">{formatVendorType(row.original.vendorType)}</span>
      ),
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "email",
      header: "Email",
      accessorKey: "email",
      cell: ({ row }) => (
        <span className="truncate text-sm text-muted-foreground">
          {row.getValue("email") || "—"}
        </span>
      ),
      size: 220,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "phone",
      header: "Phone",
      accessorKey: "phone",
      cell: ({ row }) => <span className="text-sm">{row.getValue("phone") || "—"}</span>,
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "isActive",
      cell: ({ row }) => (
        <VendorStatusCell vendorId={row.original.id} isActive={row.original.isActive} />
      ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
  ];
}

export type { VendorColumnActions };
