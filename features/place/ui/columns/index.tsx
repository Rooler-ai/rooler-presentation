import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { PlaceRow } from "@/entities/place";

export function getPlaceColumns(): ColumnDef<PlaceRow>[] {
  return [
    {
      id: "name",
      header: "Name",
      accessorKey: "name",
      cell: ({ row }) => <div className="font-medium truncate">{row.getValue("name")}</div>,
      size: 200,
      minSize: 160,
      enableHiding: false,
    },
    {
      id: "street1",
      header: "Street 1",
      accessorKey: "street1",
      cell: ({ row }) => <span className="text-sm truncate">{row.getValue("street1")}</span>,
      size: 200,
      minSize: 160,
    },
    {
      id: "street2",
      header: "Street 2",
      accessorKey: "street2",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm truncate">
          {row.getValue("street2") || "—"}
        </span>
      ),
      size: 180,
      minSize: 140,
    },
    {
      id: "city",
      header: "City",
      accessorKey: "city",
      cell: ({ row }) => <span className="text-sm truncate">{row.getValue("city")}</span>,
      size: 140,
      minSize: 100,
    },
    {
      id: "state",
      header: "State",
      accessorKey: "state",
      cell: ({ row }) => <span className="text-sm">{row.getValue("state")}</span>,
      size: 80,
      minSize: 60,
    },
    {
      id: "postalCode",
      header: "Postal Code",
      accessorKey: "postalCode",
      cell: ({ row }) => <span className="text-sm font-mono">{row.getValue("postalCode")}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "phone",
      header: "Phone",
      accessorKey: "phone",
      cell: ({ row }) => <span className="text-sm">{row.getValue("phone")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "email",
      header: "Email",
      accessorKey: "email",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm truncate">{row.getValue("email")}</span>
      ),
      size: 220,
      minSize: 180,
    },
    {
      id: "contact",
      header: "Contact",
      accessorKey: "contact",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm truncate">
          {row.getValue("contact") || "—"}
        </span>
      ),
      size: 160,
      minSize: 120,
    },
  ];
}
