import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { HoverPrefetchLink, OutlineStatusBadge } from "@/shared/ui";

import type {
  ArReconciliationLineRead,
  ArReconciliationUserRef,
  ArRemittanceRowRead,
  LoadInvoiceStatus,
} from "@/shared/api/generated/models";
import { formatArDate, formatArDateTime, formatArMoney, formatArStatus } from "../lib/formatters";
import { AR_LOAD_INVOICE_STATUS_CONFIG } from "../model/load-invoice-status-config";
import {
  AR_RECONCILIATION_MATCH_STATUS_CONFIG,
  AR_RECONCILIATION_NOT_IN_RUN_STATUS,
} from "../model/reconciliation-status-config";

const text = (value: string | number | null | undefined) => (
  <span className="block truncate text-sm">{value ?? "—"}</span>
);

const money = (value: string | null | undefined) => (
  <span className="text-sm tabular-nums">{value == null ? "—" : formatArMoney(value)}</span>
);

/** "Mark as reconciled" state of a line or report row — who marked it, and when, on hover. */
const reconciledCell = (
  reconciledAt: string | null | undefined,
  reconciledBy: ArReconciliationUserRef | null | undefined,
) => {
  if (!reconciledAt) return text(null);
  const who = reconciledBy?.full_name ? `${reconciledBy.full_name} · ` : "";
  return (
    <span title={`${who}${formatArDateTime(reconciledAt)}`}>
      <OutlineStatusBadge label="Reconciled" className="text-accent-green" showCheck />
    </span>
  );
};

/** How the backend tied the report's line to the invoice (`matched_by`). */
const MATCHED_BY_LABEL: Record<string, string> = {
  invoice_number: "Invoice number",
  load_number: "Load number",
  manual: "Manual",
};

/**
 * "Invoices in System" (Figma 4602:72006) — our side of a matched invoice: what was
 * billed and what we were owed when the report was imported.
 */
export function getArReconciliationSystemColumns({
  invoiceHref,
}: {
  invoiceHref?: (invoiceUuid: string) => string;
}): ColumnDef<ArReconciliationLineRead>[] {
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
      // The invoice's live status, not the run's verdict — that is on the file side.
      id: "invoice_status",
      header: "Status",
      accessorKey: "invoice_status",
      cell: ({ row }) => {
        const status = row.original.invoice_status;
        if (!status) return text(null);
        const config = AR_LOAD_INVOICE_STATUS_CONFIG[status as LoadInvoiceStatus];
        return (
          <OutlineStatusBadge
            label={config?.label ?? formatArStatus(status)}
            className={config?.textClassName}
            icon={config?.icon}
          />
        );
      },
      size: 160,
      minSize: 120,
      enableSorting: false,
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
  ];
}

/**
 * "Invoices in File" — the same invoice as the payer's report has it: its own invoice
 * number, PO, check and date (`external_*`, from the first report row that paid it), what
 * it credited (gross, all rows), what the payer kept, and what is left over. Built from
 * the invoice's own line, so each row sits level with its twin in the system table.
 */
export function getArReconciliationFileColumns(): ColumnDef<ArReconciliationLineRead>[] {
  return [
    {
      id: "match_status",
      header: "Result",
      accessorKey: "match_status",
      cell: ({ row }) => {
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
      enableHiding: false,
    },
    {
      id: "external_invoice_ref",
      header: "Invoice",
      accessorKey: "external_invoice_ref",
      cell: ({ row }) => text(row.original.external_invoice_ref),
      size: 150,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "external_load_ref",
      header: "PO #",
      accessorKey: "external_load_ref",
      cell: ({ row }) => text(row.original.external_load_ref),
      size: 130,
      minSize: 100,
      enableSorting: false,
    },
    {
      // A split payment names several checks — the first, and how many more.
      id: "external_reference",
      header: "Check #",
      accessorKey: "external_reference",
      cell: ({ row }) => {
        const more = (row.original.remittance_rows?.length ?? 0) - 1;
        const reference = row.original.external_reference;
        return text(reference && more > 0 ? `${reference} +${more}` : reference);
      },
      size: 150,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "external_payment_date",
      header: "Check date",
      accessorKey: "external_payment_date",
      cell: ({ row }) =>
        text(
          row.original.external_payment_date
            ? formatArDate(row.original.external_payment_date)
            : null,
        ),
      size: 140,
      minSize: 110,
      enableSorting: false,
    },
    {
      // Gross — including whatever the payer kept as its fee.
      id: "received_amount",
      header: "External",
      accessorKey: "received_amount",
      cell: ({ row }) => money(row.original.received_amount),
      size: 140,
      minSize: 100,
    },
    {
      id: "fee_amount",
      header: "Fee",
      accessorKey: "fee_amount",
      cell: ({ row }) => money(row.original.fee_amount),
      size: 120,
      minSize: 90,
    },
    {
      // External minus internal, like the run's own Difference: negative = underpaid.
      id: "difference",
      header: "Difference",
      accessorKey: "difference",
      cell: ({ row }) => money(row.original.difference),
      size: 140,
      minSize: 100,
    },
    {
      id: "matched_by",
      header: "Matched by",
      accessorKey: "matched_by",
      cell: ({ row }) => {
        const matchedBy = row.original.matched_by;
        return text(matchedBy ? (MATCHED_BY_LABEL[matchedBy] ?? formatArStatus(matchedBy)) : null);
      },
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "reconciled_at",
      header: "Reconciled",
      accessorKey: "reconciled_at",
      cell: ({ row }) => reconciledCell(row.original.reconciled_at, row.original.reconciled_by),
      size: 140,
      minSize: 120,
      enableSorting: false,
    },
  ];
}

/**
 * One row of the Unmatched tab: an invoice of the run the report never mentions, or a
 * payment line of the report that matched none of the run's invoices.
 */
export type ArReconciliationUnmatchedRow =
  | { kind: "invoice"; id: string; line: ArReconciliationLineRead }
  | { kind: "report"; id: string; row: ArRemittanceRowRead };

/**
 * The Unmatched tab (Figma 4624:79547) — both sides in one table. An invoice reads from
 * its line (what we billed, nothing received); a report line reads as the report states
 * it (its invoice / load reference, the check date, what it credited).
 */
export function getArReconciliationUnmatchedColumns({
  invoiceHref,
}: {
  invoiceHref?: (invoiceUuid: string) => string;
}): ColumnDef<ArReconciliationUnmatchedRow>[] {
  return [
    {
      id: "invoice",
      header: "Invoice",
      cell: ({ row }) => {
        const item = row.original;
        if (item.kind === "report") return text(item.row.invoice_ref ?? item.row.load_ref);
        const { invoice_number: label, ar_invoice_uuid: invoiceUuid } = item.line;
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
      enableSorting: false,
    },
    {
      // When the invoice went out, or the date the report paid on.
      id: "date",
      header: "Date",
      cell: ({ row }) => {
        const item = row.original;
        const date = item.kind === "report" ? item.row.payment_date : item.line.invoice_date;
        return text(date ? formatArDate(date) : null);
      },
      size: 160,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => {
        const item = row.original;
        const config =
          item.kind === "report"
            ? AR_RECONCILIATION_NOT_IN_RUN_STATUS
            : AR_RECONCILIATION_MATCH_STATUS_CONFIG[item.line.match_status];
        return (
          <OutlineStatusBadge
            label={
              config?.label ?? formatArStatus(item.kind === "invoice" ? item.line.match_status : "")
            }
            className={config?.textClassName}
            icon={config?.icon}
          />
        );
      },
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      // The report names no customer.
      id: "customer",
      header: "Customer",
      cell: ({ row }) =>
        text(row.original.kind === "invoice" ? row.original.line.customer_name : null),
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "internal",
      header: "Internal",
      cell: ({ row }) =>
        money(row.original.kind === "invoice" ? row.original.line.expected_amount : null),
      size: 160,
      minSize: 100,
      enableSorting: false,
    },
    {
      // Gross — what the report credited, fee included.
      id: "external",
      header: "External",
      cell: ({ row }) =>
        money(row.original.kind === "report" ? row.original.row.gross_amount : null),
      size: 160,
      minSize: 100,
      enableSorting: false,
    },
    {
      // External minus internal: the whole invoice short, or the whole payment unclaimed.
      id: "difference",
      header: "Difference",
      cell: ({ row }) => {
        const item = row.original;
        return money(item.kind === "report" ? item.row.gross_amount : item.line.difference);
      },
      size: 160,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "reconciled",
      header: "Reconciled",
      cell: ({ row }) => {
        const item = row.original;
        const source = item.kind === "report" ? item.row : item.line;
        return reconciledCell(source.reconciled_at, source.reconciled_by);
      },
      size: 160,
      minSize: 120,
      enableSorting: false,
      meta: { grow: true },
    },
  ];
}
