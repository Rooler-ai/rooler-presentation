"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { companyColumn } from "@/shared/ui";

import type { AdjustmentReportRow } from "@/shared/api/generated/models";

import { formatDate, formatMoney } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

export function getPayrollAdjustmentsReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<AdjustmentReportRow>[] {
  const columns: ColumnDef<AdjustmentReportRow>[] = [
    {
      id: "effective_date",
      accessorKey: "effective_date",
      header: "Date",
      cell: ({ row }) => (
        <span className="truncate">{formatDate(row.original.effective_date)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "driver",
      accessorFn: (row) => row.driver.full_name,
      header: "Driver",
      cell: ({ row }) => <span className="truncate">{row.original.driver.full_name}</span>,
      size: 180,
      minSize: 130,
    },
    {
      id: "truck_number",
      accessorKey: "truck_number",
      header: "Truck",
      cell: ({ row }) =>
        row.original.truck_number ? (
          <span className="truncate">{row.original.truck_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
    },
    {
      id: "financial_type",
      accessorFn: (row) => row.financial_type?.name,
      header: "Type",
      cell: ({ row }) =>
        row.original.financial_type ? (
          <span className="truncate">{row.original.financial_type.name}</span>
        ) : (
          <Empty />
        ),
      size: 160,
      minSize: 120,
    },
    {
      id: "description",
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) =>
        row.original.description ? (
          <span className="truncate text-label-secondary">{row.original.description}</span>
        ) : (
          <Empty />
        ),
      size: 220,
      minSize: 140,
      enableSorting: false,
      meta: { grow: true },
    },
    {
      id: "amount",
      accessorFn: (row) => Number(row.amount),
      header: "Amount",
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amount)}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "payroll_run",
      accessorFn: (row) => row.payroll_run?.settlement_number,
      header: "Settlement",
      cell: ({ row }) =>
        row.original.payroll_run?.settlement_number ? (
          <span className="truncate">{row.original.payroll_run.settlement_number}</span>
        ) : (
          <Empty />
        ),
      size: 140,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "driver_payroll_line",
      header: "Statement",
      cell: ({ row }) =>
        row.original.driver_payroll_line?.statement_number ? (
          <span className="truncate">{row.original.driver_payroll_line.statement_number}</span>
        ) : (
          <Empty />
        ),
      size: 140,
      minSize: 110,
      enableSorting: false,
    },
  ];
  // Several companies selected: whose row it is, right after the row's id.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<AdjustmentReportRow>((row) => row.company),
    );
  return columns;
}
