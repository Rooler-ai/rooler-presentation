"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { companyColumn } from "@/shared/ui";

import type { PayrollHistoryReportRow } from "@/shared/api/generated/models";

import { formatDateRange, formatMiles, formatMoney, formatRpm, titleCase } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

export function getPayrollHistoryReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<PayrollHistoryReportRow>[] {
  const columns: ColumnDef<PayrollHistoryReportRow>[] = [
    {
      id: "statement_number",
      accessorKey: "statement_number",
      header: "Payroll ID",
      cell: ({ row }) =>
        row.original.statement_number ? (
          <span className="truncate font-medium">{row.original.statement_number}</span>
        ) : (
          <Empty />
        ),
      size: 130,
      minSize: 100,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <span className="truncate capitalize">{row.original.status}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "driver",
      accessorFn: (row) => row.driver?.full_name,
      header: "Driver",
      cell: ({ row }) =>
        row.original.driver?.full_name ? (
          <span className="truncate">{row.original.driver.full_name}</span>
        ) : (
          <Empty />
        ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "contract_type",
      accessorKey: "contract_type",
      header: "Role",
      cell: ({ row }) =>
        row.original.contract_type ? (
          <span className="truncate">{titleCase(row.original.contract_type)}</span>
        ) : (
          <Empty />
        ),
      size: 140,
      minSize: 110,
    },
    {
      id: "period",
      accessorFn: (row) => row.period_start,
      header: "Period",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDateRange(row.original.period_start, row.original.period_end)}
        </span>
      ),
      size: 220,
      minSize: 160,
    },
    {
      id: "total_trips",
      accessorKey: "total_trips",
      header: "Trips",
      cell: ({ row }) => <span className="tabular-nums">{row.original.total_trips}</span>,
      size: 90,
      minSize: 70,
    },
    {
      id: "total_miles",
      accessorKey: "total_miles",
      header: "Miles",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMiles(row.original.total_miles)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "rpm",
      accessorKey: "rpm",
      header: "Trip rate",
      cell: ({ row }) => <span className="tabular-nums">{formatRpm(row.original.rpm)}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "total_gross",
      accessorKey: "total_gross",
      header: "Gross",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.total_gross)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "total_deductions",
      accessorKey: "total_deductions",
      header: "Deductions",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.total_deductions)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "fuel_amount",
      accessorKey: "fuel_amount",
      header: "Fuel charged",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.fuel_amount)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "toll_amount",
      accessorKey: "toll_amount",
      header: "Toll charged",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.toll_amount)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "balance_total",
      accessorKey: "balance_total",
      header: "Balance (current)",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.balance_total)}</span>
      ),
      size: 150,
      minSize: 110,
    },
    {
      id: "total_net",
      accessorKey: "total_net",
      header: "Net pay",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.total_net)}</span>
      ),
      size: 130,
      minSize: 100,
      meta: { grow: true },
    },
  ];
  // Several companies selected: whose row it is, right after the row's id.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<PayrollHistoryReportRow>((row) => row.company),
    );
  return columns;
}
