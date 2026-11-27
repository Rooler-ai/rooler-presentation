import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { HoverPrefetchLink, OutlineStatusBadge, companyColumn } from "@/shared/ui";

import type { ArReconciliationRead } from "@/shared/api/generated/models";
import { formatArDate, formatArMoney, formatArStatus } from "../lib/formatters";
import { AR_RECONCILIATION_STATUS_CONFIG } from "../model/reconciliation-status-config";

const moneyCell = (value: string) => (
  <span className="text-sm tabular-nums">{formatArMoney(value)}</span>
);

export interface ArReconciliationColumnActions {
  /** The run page's URL — built by the caller, which owns the company-scoped routes. */
  getRunHref: (runUuid: string) => string;
  /** Add the run's Company column — only while the page spans several companies. */
  showCompany?: boolean;
}

/** Columns of the Reconciliation tab — one row per run. */
export function getArReconciliationColumns({
  getRunHref,
  showCompany = false,
}: ArReconciliationColumnActions): ColumnDef<ArReconciliationRead>[] {
  return [
    {
      id: "number",
      header: "Number",
      accessorKey: "number",
      cell: ({ row }) => (
        <HoverPrefetchLink
          href={getRunHref(row.original.uuid)}
          className="text-sm font-medium text-primary hover:underline"
        >
          #{row.original.number}
        </HoverPrefetchLink>
      ),
      size: 120,
      minSize: 90,
      enableHiding: false,
    },
    ...(showCompany
      ? [
          companyColumn<ArReconciliationRead>((run) => run.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      // When the report was imported, else when the run was created — present on drafts too.
      id: "reconciled_date",
      header: "Reconciled date",
      accessorKey: "reconciled_date",
      cell: ({ row }) => (
        <span className="text-sm">{formatArDate(row.original.reconciled_date)}</span>
      ),
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => {
        const config = AR_RECONCILIATION_STATUS_CONFIG[row.original.status];
        return (
          <OutlineStatusBadge
            label={config?.label ?? formatArStatus(row.original.status)}
            className={config?.textClassName}
            icon={config?.icon}
          />
        );
      },
      size: 160,
      minSize: 100,
    },
    {
      id: "invoice_count",
      header: "Invoices",
      accessorKey: "invoice_count",
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.invoice_count}</span>,
      size: 160,
      minSize: 80,
    },
    {
      // What the run's invoices were owed.
      id: "expected_total",
      header: "Internal",
      accessorKey: "expected_total",
      cell: ({ row }) => moneyCell(row.original.expected_total),
      size: 160,
      minSize: 110,
    },
    {
      // What the payer's report credited — gross of any fee they kept.
      id: "received_total",
      header: "External",
      accessorKey: "received_total",
      cell: ({ row }) => moneyCell(row.original.received_total),
      size: 160,
      minSize: 110,
    },
    {
      id: "difference",
      header: "Difference",
      accessorKey: "difference",
      cell: ({ row }) => moneyCell(row.original.difference),
      size: 160,
      minSize: 110,
    },
    {
      id: "posted_by",
      header: "Finished by",
      accessorKey: "posted_by",
      cell: ({ row }) => (
        <span className="block truncate text-sm">{row.original.posted_by?.full_name ?? "—"}</span>
      ),
      size: 160,
      minSize: 130,
      enableSorting: false,
      // The last column absorbs the leftover width, as in the design.
      meta: { grow: true },
    },
  ];
}
