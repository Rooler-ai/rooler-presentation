"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { CalendarRange, Banknote, CircleDot, ExternalLink, FileText, Hash } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { StatusBadge } from "@/shared/ui";
import { formatDate } from "@/shared/lib/format";

import type { InvoiceRead } from "@/shared/api/generated/models";

import { formatCents } from "../lib/format-cents";
import { invoiceStatusConfig } from "../model/invoice-status";

const ColumnHeader = ({ icon: Icon, label }: { icon: typeof Hash; label: string }) => (
  <span className="flex items-center gap-1.5">
    <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />
    {label}
  </span>
);

export function getInvoiceColumns(): ColumnDef<InvoiceRead>[] {
  return [
    {
      id: "number",
      accessorKey: "number",
      header: () => <ColumnHeader icon={Hash} label="Invoice" />,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.number ?? row.original.uuid.slice(0, 8)}</span>
      ),
      size: 160,
      minSize: 120,
    },
    {
      id: "status",
      accessorKey: "status",
      header: () => <ColumnHeader icon={CircleDot} label="Status" />,
      cell: ({ row }) => {
        const config = invoiceStatusConfig(row.original.status);
        return <StatusBadge label={config.label} color={config.dotColor} />;
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "period",
      header: () => <ColumnHeader icon={CalendarRange} label="Period" />,
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {[formatDate(row.original.period_start), formatDate(row.original.period_end)]
            .filter((v) => v !== "—")
            .join(" – ") || "—"}
        </span>
      ),
      size: 180,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "amount_due",
      accessorKey: "amount_due",
      header: () => <ColumnHeader icon={Banknote} label="Amount due" />,
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCents(row.original.amount_due, row.original.currency)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "amount_paid",
      accessorKey: "amount_paid",
      header: () => <ColumnHeader icon={Banknote} label="Amount paid" />,
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCents(row.original.amount_paid, row.original.currency)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: () => <ColumnHeader icon={CalendarRange} label="Created" />,
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatDate(row.original.created_at)}</span>
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const { hosted_invoice_url, invoice_pdf } = row.original;
        if (!hosted_invoice_url && !invoice_pdf) return null;
        return (
          <div className="flex justify-end gap-1">
            {hosted_invoice_url ? (
              <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                <a
                  href={hosted_invoice_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View invoice"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            ) : null}
            {invoice_pdf ? (
              <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                <a
                  href={invoice_pdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Download PDF"
                >
                  <FileText className="h-3.5 w-3.5" />
                </a>
              </Button>
            ) : null}
          </div>
        );
      },
      size: 72,
      minSize: 72,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
