"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { companyColumn, StatementCell } from "@/shared/ui";
import type { TollTransactionRead } from "@/shared/api/generated/models";

import { formatAgency, formatDate, formatMoney, formatPlazas } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

/** Sortable numeric value behind a decimal-string money field. */
const numeric = (value: string | null | undefined): number | null =>
  value === null || value === undefined || value === "" || Number.isNaN(Number(value))
    ? null
    : Number(value);

export function getTollsReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<TollTransactionRead>[] {
  const columns: ColumnDef<TollTransactionRead>[] = [
    {
      id: "entry_at",
      accessorFn: (row) => row.entry_at ?? row.post_date,
      header: "Date",
      cell: ({ row }) => (
        <span className="truncate font-medium">
          {formatDate(row.original.entry_at ?? row.original.post_date)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "driver",
      accessorFn: (row) => row.driver?.name,
      header: "Driver",
      cell: ({ row }) =>
        row.original.driver?.name ? (
          <span className="truncate">{row.original.driver.name}</span>
        ) : (
          <Empty />
        ),
      size: 170,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "truck",
      accessorFn: (row) => row.truck?.truck_number,
      header: "Truck",
      cell: ({ row }) =>
        row.original.truck ? (
          <span className="truncate">{row.original.truck.truck_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "provider",
      accessorKey: "provider",
      header: "Provider",
      cell: ({ row }) => <span className="truncate capitalize">{row.original.provider}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "toll_agency",
      accessorKey: "toll_agency",
      header: "Agency",
      cell: ({ row }) => <span className="truncate">{formatAgency(row.original)}</span>,
      size: 170,
      minSize: 120,
    },
    {
      id: "plaza",
      header: "Plaza",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{formatPlazas(row.original)}</span>
      ),
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "plate_number",
      accessorKey: "plate_number",
      header: "Plate",
      cell: ({ row }) =>
        row.original.plate_number ? (
          <span className="truncate font-mono text-sm">{row.original.plate_number}</span>
        ) : (
          <Empty />
        ),
      size: 130,
      minSize: 100,
    },
    {
      id: "toll_charge",
      accessorFn: (row) => numeric(row.toll_charge),
      header: "Toll charge",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatMoney(row.original.toll_charge, row.original.currency)}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "statement",
      accessorFn: (row) => row.statement?.statement_number ?? null,
      header: "Statement",
      cell: ({ row }) => (
        <StatementCell charged={row.original.charged} statement={row.original.statement} />
      ),
      size: 160,
      minSize: 110,
      enableSorting: false,
      meta: { grow: true },
    },
  ];
  // Several companies selected: whose row it is, right after the row's id.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<TollTransactionRead>((row) => row.company),
    );
  return columns;
}
