"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { AgingSummaryRow } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { companyColumn, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { IconArrowNarrowUpRight } from "@/shared/ui/icons";

import { useAgingReportQuery } from "../hooks/use-aging-report-query";
import { customerRowId } from "../lib/customer-row-id";
import { formatMoney } from "../lib/formatters";

const money = (value: number | undefined) =>
  formatMoney(value === undefined ? null : String(value));

const sum = (rows: AgingSummaryRow[], pick: (row: AgingSummaryRow) => number | undefined) =>
  rows.reduce((total, row) => total + (pick(row) ?? 0), 0);

/**
 * One aging bucket column. Zeroes render muted so the eye lands on the cells
 * that carry money; `overdueTone` tints non-zero cells — the debt is past due.
 */
const bucketColumn = (
  id: string,
  header: string,
  pick: (row: AgingSummaryRow) => number | undefined,
  rows: AgingSummaryRow[],
  overdueTone = false,
): ColumnDef<AgingSummaryRow> => ({
  id,
  header,
  accessorFn: (row) => pick(row) ?? 0,
  cell: ({ row }) => {
    const value = pick(row.original) ?? 0;
    return (
      <span
        className={cn(
          "text-sm font-medium",
          value === 0 ? "text-label-quaternary" : overdueTone ? "text-destructive" : undefined,
        )}
      >
        {money(value)}
      </span>
    );
  },
  footer: () => <span className="text-sm font-semibold">{money(sum(rows, pick))}</span>,
  size: 140,
  minSize: 120,
});

const getColumns = (
  rows: AgingSummaryRow[],
  onOpenBroker: (brokerUuid: string) => void,
  onOpenCustomerInvoices: AgingReportTableProps["onOpenCustomerInvoices"],
  showCompany: boolean,
): ColumnDef<AgingSummaryRow>[] => [
  {
    id: "customer",
    accessorKey: "broker_name",
    header: "Customer",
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
  // Several companies: one row per (company, customer) — say whose receivable it is.
  ...(showCompany ? [companyColumn<AgingSummaryRow>((row) => row.company)] : []),
  {
    id: "openInvoices",
    accessorKey: "open_invoice_count",
    header: "Open Invoices",
    cell: ({ row }) => <span className="text-sm">{row.original.open_invoice_count}</span>,
    size: 130,
    minSize: 110,
  },
  bucketColumn("current", "Current", (r) => r.current, rows),
  bucketColumn("b1_30", "1–30", (r) => r.bucket_1_30, rows, true),
  bucketColumn("b31_60", "31–60", (r) => r.bucket_31_60, rows, true),
  bucketColumn("b61_90", "61–90", (r) => r.bucket_61_90, rows, true),
  bucketColumn("b90plus", "90+", (r) => r.bucket_90_plus, rows, true),
  {
    id: "totalOutstanding",
    accessorKey: "total_outstanding",
    header: "Total Outstanding",
    cell: ({ row }) => (
      <span className="text-sm font-semibold">{money(row.original.total_outstanding)}</span>
    ),
    footer: () => (
      <span className="text-sm font-semibold">{money(sum(rows, (r) => r.total_outstanding))}</span>
    ),
    size: 160,
    minSize: 140,
  },
  ...(onOpenCustomerInvoices
    ? [
        {
          id: "openInvoicesLink",
          header: "",
          enableHiding: false,
          cell: ({ row }) =>
            row.original.broker_uuid ? (
              <button
                type="button"
                onClick={() =>
                  onOpenCustomerInvoices(
                    row.original.broker_uuid as string,
                    // Only a multi-company view needs the row's company spelled out.
                    showCompany ? row.original.company?.uuid : undefined,
                  )
                }
                className="flex cursor-pointer items-center gap-1 text-sm font-medium text-primary hover:underline [text-underline-position:from-font]"
              >
                Invoices
                <IconArrowNarrowUpRight className="size-4" aria-hidden />
              </button>
            ) : null,
          size: 110,
          minSize: 100,
        } satisfies ColumnDef<AgingSummaryRow>,
      ]
    : []),
];

/**
 * Aging tab of Accounts receivable (QF-6) — the standard customer × bucket AR
 * aging matrix off `GET /reports/receivables/aging`. Buckets are computed
 * server-side from each invoice's EFFECTIVE due date (broker terms override,
 * else the company default), so this table only renders. Customers with
 * nothing outstanding are dropped — an all-zero row is noise here, unlike the
 * Invoice Reports statement. Rows are per (company, customer); the footer sums
 * every row.
 */
export interface AgingReportTableProps {
  /**
   * The trailing "Invoices ↗" column — jumps to the customer's invoices (the
   * host page owns the tab URL, so the navigation is injected). Omit it and
   * the column disappears. The customer-name link opens the broker panel.
   * `companyUuid` is the row's company while several are selected: the host
   * adds it as a `company.uuid` filter so the list holds only that company's
   * invoices — it never narrows `?company=`, the user's global choice.
   */
  onOpenCustomerInvoices?: (brokerUuid: string, companyUuid?: string) => void;
}

export function AgingReportTable({ onOpenCustomerInvoices }: AgingReportTableProps = {}) {
  const { data, isLoading, isError } = useAgingReportQuery();
  const { onOpenBroker } = useEntityDetailUrlOpeners();
  const rows = useMemo(
    () => (data ?? []).filter((row) => (row.total_outstanding ?? 0) !== 0),
    [data],
  );
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getColumns(rows, onOpenBroker, onOpenCustomerInvoices, showCompany),
    [rows, onOpenBroker, onOpenCustomerInvoices, showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="ar-aging-report"
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={customerRowId}
        isLoading={isLoading}
        emptyState={
          <p className="py-8 text-center text-sm text-label-tertiary">
            {isError
              ? "Could not load the aging report — reload to retry."
              : "Nothing outstanding — every invoice is settled."}
          </p>
        }
      />
    </div>
  );
}
