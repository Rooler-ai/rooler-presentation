"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { InvoiceSummaryRow } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { toIsoDate } from "@/shared/lib/format";
import { companyColumn, DateField, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import { useInvoiceSummaryQuery } from "../hooks/use-invoice-summary-query";
import { customerRowId } from "../lib/customer-row-id";
import { formatMoney } from "../lib/formatters";

const money = (value: number | undefined) =>
  formatMoney(value === undefined ? null : String(value));

/** Right-aligned money cell; the negative tint marks a customer in credit. */
const MoneyCell = ({ value }: { value: number | undefined }) => (
  <span
    className={(value ?? 0) < 0 ? "text-sm font-medium text-destructive" : "text-sm font-medium"}
  >
    {money(value)}
  </span>
);

const sum = (rows: InvoiceSummaryRow[], pick: (row: InvoiceSummaryRow) => number | undefined) =>
  rows.reduce((total, row) => total + (pick(row) ?? 0), 0);

const getColumns = (
  rows: InvoiceSummaryRow[],
  onOpenBroker: (brokerUuid: string) => void,
  showCompany: boolean,
): ColumnDef<InvoiceSummaryRow>[] => [
  {
    id: "customer",
    accessorKey: "broker_name",
    header: "Customer Name",
    // "No broker" rows carry no uuid — nothing to open, plain text.
    cell: ({ row }) =>
      row.original.broker_uuid ? (
        <button
          type="button"
          onClick={() => onOpenBroker(row.original.broker_uuid as string)}
          className="cursor-pointer truncate text-sm/5 font-medium text-primary underline [text-underline-position:from-font]"
        >
          {row.original.broker_name}
        </button>
      ) : (
        <span className="text-sm font-medium">{row.original.broker_name}</span>
      ),
    footer: () => <span className="text-sm font-semibold">Total</span>,
    size: 260,
    minSize: 200,
  },
  // Several companies: one row per (company, customer) — say whose statement it is.
  ...(showCompany ? [companyColumn<InvoiceSummaryRow>((row) => row.company)] : []),
  {
    id: "customerId",
    accessorKey: "customer_id",
    header: "Customer ID",
    cell: ({ row }) => <span className="text-sm">{row.original.customer_id ?? "—"}</span>,
    size: 140,
    minSize: 120,
  },
  {
    id: "beginningBalance",
    accessorKey: "beginning_balance",
    header: "Beginning Balance",
    cell: ({ row }) => <MoneyCell value={row.original.beginning_balance} />,
    footer: () => (
      <span className="text-sm font-semibold">{money(sum(rows, (r) => r.beginning_balance))}</span>
    ),
    size: 170,
    minSize: 150,
  },
  {
    id: "accrual",
    accessorKey: "accrual",
    header: "Accrual",
    cell: ({ row }) => <MoneyCell value={row.original.accrual} />,
    footer: () => (
      <span className="text-sm font-semibold">{money(sum(rows, (r) => r.accrual))}</span>
    ),
    size: 150,
    minSize: 130,
  },
  {
    id: "paid",
    accessorKey: "paid",
    header: "Paid",
    cell: ({ row }) => <MoneyCell value={row.original.paid} />,
    footer: () => <span className="text-sm font-semibold">{money(sum(rows, (r) => r.paid))}</span>,
    size: 150,
    minSize: 130,
  },
  {
    id: "endingBalance",
    accessorKey: "ending_balance",
    header: "Ending Balance",
    cell: ({ row }) => <MoneyCell value={row.original.ending_balance} />,
    footer: () => (
      <span className="text-sm font-semibold">{money(sum(rows, (r) => r.ending_balance))}</span>
    ),
    size: 170,
    minSize: 150,
  },
  {
    id: "invoiceCount",
    accessorKey: "invoice_count",
    header: "Invoices",
    cell: ({ row }) => <span className="text-sm">{row.original.invoice_count ?? 0}</span>,
    size: 110,
    minSize: 90,
  },
];

/** First day of the current month, ISO — the range the report opens on. */
const monthStart = () => {
  const now = new Date();
  return toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
};

/**
 * Invoice Reports tab of Accounts receivable (QF-3) — a balance-forward
 * statement per customer over an inclusive date range:
 * `ending = beginning + accrual − paid`, derived server-side so every row
 * reconciles. A plain array (no pagination); customers with no movement stay
 * listed so the beginning balance is visible. Rows are per (company, customer).
 */
export function InvoiceSummaryTable() {
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(() => toIsoDate(new Date()));

  const { data, isLoading, isError } = useInvoiceSummaryQuery(startDate, endDate);
  const { onOpenBroker } = useEntityDetailUrlOpeners();
  const rows = useMemo(() => data ?? [], [data]);
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getColumns(rows, onOpenBroker, showCompany),
    [rows, onOpenBroker, showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="ar-invoice-summary"
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={customerRowId}
        isLoading={isLoading}
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <DateField
              value={startDate}
              onChange={setStartDate}
              max={endDate || undefined}
              placeholder="Start date"
              className="h-9 w-[150px]"
            />
            <span className="text-sm text-label-tertiary">—</span>
            <DateField
              value={endDate}
              onChange={setEndDate}
              min={startDate || undefined}
              placeholder="End date"
              className="h-9 w-[150px]"
            />
          </div>
        )}
        emptyState={
          <p className="py-8 text-center text-sm text-label-tertiary">
            {isError
              ? "Could not load the report — try a different range or reload."
              : "No invoice activity in this range."}
          </p>
        }
      />
    </div>
  );
}
