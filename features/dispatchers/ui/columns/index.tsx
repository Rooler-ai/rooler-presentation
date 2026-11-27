import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { DispatcherRow } from "@/entities/dispatcher";
import { DispatcherPageLink } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";

import { DispatcherOnlineCell, DispatcherStatusCell } from "./status-cell";

export function getDispatcherColumns(): ColumnDef<DispatcherRow>[] {
  return [
    {
      id: "name",
      header: "Name",
      accessorKey: "name",
      // The name is the click target, as on every other list here — the row
      // itself is not clickable, so the link also opens in a new tab.
      cell: ({ row }) => (
        <DispatcherPageLink
          dispatcherUuid={row.original.id}
          name={row.original.name}
          className="truncate pr-2"
        />
      ),
      size: 240,
      minSize: 180,
      enableHiding: false,
    },
    {
      id: "email",
      header: "Email",
      accessorKey: "email",
      cell: ({ row }) => (
        <span className="truncate text-sm text-muted-foreground">{row.original.email || "—"}</span>
      ),
      size: 240,
      minSize: 180,
    },
    {
      id: "phone",
      header: "Phone",
      accessorKey: "phone",
      cell: ({ row }) => <span className="text-sm">{row.original.phone || "—"}</span>,
      size: 160,
      minSize: 120,
    },
    {
      id: "role",
      header: "Role",
      accessorKey: "roleName",
      cell: ({ row }) => <span className="truncate text-sm">{row.original.roleName || "—"}</span>,
      size: 160,
      minSize: 120,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => <DispatcherStatusCell status={row.original.status} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "online",
      header: "Online",
      accessorKey: "isOnline",
      cell: ({ row }) => <DispatcherOnlineCell isOnline={row.original.isOnline} />,
      size: 120,
      minSize: 100,
    },
    {
      // One badge per company, NOT the single-company column that folds away
      // under one selected company: a member's access spans companies whatever
      // is selected, and these are the selected ones they can dispatch for.
      id: "companies",
      header: "Dispatches for",
      accessorKey: "companies",
      cell: ({ row }) =>
        row.original.companies.length ? (
          <span className="flex flex-wrap gap-1">
            {row.original.companies.map((company) => (
              <Badge key={company.uuid} variant="secondary" className="max-w-[160px]">
                <span className="truncate">{company.name}</span>
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
      size: 260,
      minSize: 160,
      enableSorting: false,
    },
  ];
}
