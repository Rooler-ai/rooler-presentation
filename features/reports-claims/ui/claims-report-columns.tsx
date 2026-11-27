"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { companyColumn } from "@/shared/ui";

import type { ClaimRead } from "@/shared/api/generated/models";

import { formatDate, formatMoney } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

const driversLabel = (row: ClaimRead): string | null => {
  const names = [row.first_driver?.full_name, row.second_driver?.full_name].filter(Boolean);
  return names.length > 0 ? names.join(", ") : null;
};

export function getClaimsReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<ClaimRead>[] {
  const columns: ColumnDef<ClaimRead>[] = [
    {
      id: "claim_id",
      accessorKey: "claim_id",
      header: "Claim ID",
      cell: ({ row }) =>
        row.original.claim_id ? (
          <span className="truncate font-medium">{row.original.claim_id}</span>
        ) : (
          <Empty />
        ),
      size: 140,
      minSize: 110,
    },
    {
      id: "incident_date",
      accessorKey: "incident_date",
      header: "Incident date",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDate(row.original.incident_date)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "claim_type",
      accessorKey: "claim_type",
      header: "Type",
      cell: ({ row }) =>
        row.original.claim_type ? (
          <span className="truncate">{row.original.claim_type}</span>
        ) : (
          <Empty />
        ),
      size: 140,
      minSize: 110,
    },
    {
      id: "truck",
      accessorFn: (row) => row.truck?.truck_number,
      header: "Truck",
      cell: ({ row }) =>
        row.original.truck?.truck_number ? (
          <span className="truncate">{row.original.truck.truck_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "trailer",
      accessorFn: (row) => row.trailer?.trailer_number,
      header: "Trailer",
      cell: ({ row }) =>
        row.original.trailer?.trailer_number ? (
          <span className="truncate">{row.original.trailer.trailer_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "drivers",
      header: "Drivers",
      cell: ({ row }) => {
        const label = driversLabel(row.original);
        return label ? <span className="truncate">{label}</span> : <Empty />;
      },
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "stage",
      accessorKey: "stage",
      header: "Stage",
      cell: ({ row }) =>
        row.original.stage ? (
          <span className="truncate capitalize">{row.original.stage.replace(/_/g, " ")}</span>
        ) : (
          <Empty />
        ),
      size: 150,
      minSize: 120,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.status ? (
          <span className="truncate capitalize">{row.original.status.replace(/_/g, " ")}</span>
        ) : (
          <Empty />
        ),
      size: 120,
      minSize: 100,
    },
    {
      id: "owed_to_org_contact",
      accessorFn: (row) => row.owed_to_org_contact?.name,
      header: "Owed to",
      cell: ({ row }) =>
        row.original.owed_to_org_contact ? (
          <span className="truncate">{row.original.owed_to_org_contact.name}</span>
        ) : (
          <Empty />
        ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "next_action_date",
      accessorKey: "next_action_date",
      header: "Next action",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDate(row.original.next_action_date)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "amount_owed",
      accessorKey: "amount_owed",
      header: "Amount owed",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.amount_owed)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "total",
      accessorKey: "total",
      header: "Total",
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.total)}</span>,
      size: 130,
      minSize: 110,
      meta: { grow: true },
    },
  ];
  // Several companies selected: whose row it is, right after the row's id.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<ClaimRead>((row) => row.company),
    );
  return columns;
}
