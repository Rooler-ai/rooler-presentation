import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { HoverPrefetchLink, OutlineStatusBadge } from "@/shared/ui";

import type { ArReconciliationLineRead } from "@/shared/api/generated/models";
import { formatArDate, formatArMoney, formatArStatus } from "../lib/formatters";
import { AR_RECONCILIATION_MATCH_STATUS_CONFIG } from "../model/reconciliation-status-config";

const text = (value: string | number | null | undefined) => (
  <span className="block truncate text-sm">{value ?? "—"}</span>
);

const money = (value: string | null | undefined) => (
  <span className="text-sm tabular-nums">{value == null ? "—" : formatArMoney(value)}</span>
);

export interface ArReconciliationLineColumnsOptions {
  /**
   * Whether the run has a report yet. Before one is uploaded every invoice is technically
   * "not in report" — showing that red on a fresh draft reads as a problem that isn't one.
   */
  hasReport: boolean;
  /** URL of the invoice's detail page — build it with `invoicePageHref`. */
  invoiceHref?: (invoiceUuid: string) => string;
}

/**
 * The invoices of one run against the payer's report (Figma 4615:78534). Named like the
 * run's own figures — Internal is what we billed, External what the report credited —
 * so a row reads the same way as the cards above the grid.
 */
export function getArReconciliationLineColumns({
  hasReport,
  invoiceHref,
}: ArReconciliationLineColumnsOptions): ColumnDef<ArReconciliationLineRead>[] {
  return [
    {
      id: "invoice_number",
      header: "Invoice",
      accessorKey: "invoice_number",
      cell: ({ row }) => {
        const { invoice_number: label, ar_invoice_uuid: invoiceUuid } = row.original;
        if (!invoiceHref || !invoiceUuid || !label) return text(label);
        return (
          <HoverPrefetchLink
            href={invoiceHref(invoiceUuid)}
            onClick={(e) => e.stopPropagation()}
            className="block truncate text-sm font-medium text-primary hover:underline"
          >
            {label}
          </HoverPrefetchLink>
        );
      },
      size: 160,
      minSize: 110,
      enableHiding: false,
    },
    {
      id: "invoice_date",
      header: "Date",
      accessorKey: "invoice_date",
      cell: ({ row }) =>
        text(row.original.invoice_date ? formatArDate(row.original.invoice_date) : null),
      size: 160,
      minSize: 100,
    },
    {
      // Where the invoice landed against the report.
      id: "match_status",
      header: "Status",
      accessorKey: "match_status",
      cell: ({ row }) => {
        if (!hasReport) return text(null);
        const config = AR_RECONCILIATION_MATCH_STATUS_CONFIG[row.original.match_status];
        return (
          <OutlineStatusBadge
            label={config?.label ?? formatArStatus(row.original.match_status)}
            className={config?.textClassName}
            icon={config?.icon}
          />
        );
      },
      size: 160,
      minSize: 120,
    },
    {
      id: "customer_name",
      header: "Customer",
      accessorKey: "customer_name",
      cell: ({ row }) => text(row.original.customer_name),
      size: 160,
      minSize: 120,
    },
    {
      // Owed when the report was imported.
      id: "expected_amount",
      header: "Internal",
      accessorKey: "expected_amount",
      cell: ({ row }) => money(row.original.expected_amount),
      size: 160,
      minSize: 100,
    },
    {
      // Gross — what the report credited, including whatever the payer kept as its fee.
      id: "received_amount",
      header: "External",
      accessorKey: "received_amount",
      cell: ({ row }) => money(row.original.received_amount),
      size: 160,
      minSize: 100,
    },
    {
      // External minus internal, like the run's own Difference: negative = underpaid.
      id: "difference",
      header: "Difference",
      accessorKey: "difference",
      cell: ({ row }) => money(row.original.difference),
      size: 160,
      minSize: 100,
      meta: { grow: true },
    },
  ];
}
