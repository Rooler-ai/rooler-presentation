"use client";

import { companyColumn, HoverPrefetchLink } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { ReceivableReportRow } from "@/shared/api/generated/models";

import { formatDate, formatDays, formatMoney } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

export interface ReceivablesReportColumnsOptions {
  /** URL of the invoice's detail page — build it with `invoicePageHref`. */
  invoiceHref?: (invoiceUuid: string) => string;
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
}

export function getReceivablesReportColumns({
  invoiceHref,
  showCompany = false,
}: ReceivablesReportColumnsOptions = {}): ColumnDef<ReceivableReportRow>[] {
  const columns: ColumnDef<ReceivableReportRow>[] = [
    {
      id: "load_number",
      accessorFn: (row) => row.load.load_number ?? row.load.internal_id,
      header: "Load #",
      cell: ({ row }) => (
        <span className="truncate font-medium">
          {row.original.load.load_number ?? row.original.load.internal_id ?? "—"}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "invoice_number",
      accessorKey: "invoice_number",
      header: "Invoice #",
      cell: ({ row }) => {
        const label = row.original.invoice_number;
        if (!label) return <Empty />;
        if (!invoiceHref) return <span className="truncate">{label}</span>;
        return (
          <HoverPrefetchLink
            href={invoiceHref(row.original.uuid)}
            onClick={(e) => e.stopPropagation()}
            className="block truncate font-medium text-primary hover:underline"
          >
            {label}
          </HoverPrefetchLink>
        );
      },
      size: 140,
      minSize: 110,
    },
    {
      id: "load_broker",
      accessorFn: (row) => row.load_broker?.name,
      header: "Customer",
      cell: ({ row }) =>
        row.original.load_broker ? (
          <span className="truncate">{row.original.load_broker.name}</span>
        ) : (
          <Empty />
        ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "load_invoice_status",
      accessorKey: "load_invoice_status",
      header: "Status",
      cell: ({ row }) => (
        <span className="truncate capitalize">
          {row.original.load_invoice_status.replace(/_/g, " ")}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "billed_total",
      accessorFn: (row) => (row.billed_total ? Number(row.billed_total) : null),
      header: "Billed total",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.billed_total)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "amount_received",
      accessorFn: (row) => (row.amount_received ? Number(row.amount_received) : null),
      header: "Received",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.amount_received)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "short_paid",
      accessorFn: (row) => (row.short_paid ? Number(row.short_paid) : null),
      header: "Balance",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.short_paid)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "invoiced_date",
      accessorKey: "invoiced_date",
      header: "Invoiced",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDate(row.original.invoiced_date)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "due_date",
      accessorKey: "due_date",
      header: "Due",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{formatDate(row.original.due_date)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "age_days",
      accessorKey: "age_days",
      header: "Age",
      cell: ({ row }) => <span className="tabular-nums">{formatDays(row.original.age_days)}</span>,
      size: 90,
      minSize: 70,
    },
    {
      id: "aging_bucket",
      accessorKey: "aging_bucket",
      header: "Aging bucket",
      cell: ({ row }) =>
        row.original.aging_bucket ? (
          <span className="truncate">{row.original.aging_bucket}</span>
        ) : (
          <Empty />
        ),
      size: 120,
      minSize: 100,
    },
    {
      id: "factoring",
      accessorFn: (row) => row.factoring?.name,
      header: "Factor",
      cell: ({ row }) =>
        row.original.factoring ? (
          <span className="truncate">{row.original.factoring.name}</span>
        ) : (
          <Empty />
        ),
      size: 150,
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
      companyColumn<ReceivableReportRow>((row) => row.company),
    );
  return columns;
}
