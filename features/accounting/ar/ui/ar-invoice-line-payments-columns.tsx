import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Pencil, Trash2 } from "lucide-react";

import { AccountingSyncBadge, AccountingSyncButton } from "@/entities/accounting-sync";
import { Button } from "@/shared/ui/components/button";
import type { ArLoadPaymentRead } from "@/shared/api/generated/models";

import { formatArDate, formatArDateTime, formatArMoney } from "../lib/formatters";

const money = (value: string | null | undefined) =>
  value != null && value !== "" ? formatArMoney(value) : "—";

const dash = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
};

/** The accounting system's column and, when the user may sync, its row button. */
export type ArInvoiceLinePaymentsSyncColumn = {
  /** `undefined` = read-only: the column shows where each payment stands, no button. */
  onSync?: (payment: ArLoadPaymentRead) => void;
};

export type ArInvoiceLinePaymentsColumnActions = {
  isBusy: boolean;
  onEdit: (payment: ArLoadPaymentRead) => void;
  onDelete: (payment: ArLoadPaymentRead) => void;
  /** Absent when no payment has been through the accounting sync and none can be. */
  sync?: ArInvoiceLinePaymentsSyncColumn;
};

export const getArInvoiceLinePaymentsColumns = (
  actions: ArInvoiceLinePaymentsColumnActions,
): ColumnDef<ArLoadPaymentRead>[] => [
  {
    id: "amount",
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <span className="block text-right font-medium tabular-nums">
        {money(row.original.amount)}
      </span>
    ),
    size: 110,
    minSize: 96,
  },
  {
    id: "payment_date",
    accessorKey: "payment_date",
    header: "Payment date",
    cell: ({ row }) => (
      <span className="tabular-nums">{formatArDate(row.original.payment_date)}</span>
    ),
    size: 120,
    minSize: 108,
  },
  {
    id: "reference_number",
    accessorKey: "reference_number",
    header: "Reference number",
    cell: ({ row }) => (
      <span className="block max-w-[160px] truncate" title={row.original.reference_number?.trim()}>
        {dash(row.original.reference_number)}
      </span>
    ),
    size: 140,
    minSize: 100,
  },
  {
    id: "note",
    accessorKey: "note",
    header: "Note",
    cell: ({ row }) => (
      <span
        className="block max-w-[180px] truncate text-muted-foreground"
        title={row.original.note?.trim() || undefined}
      >
        {dash(row.original.note)}
      </span>
    ),
    size: 160,
    minSize: 100,
  },
  {
    id: "created_at",
    accessorKey: "created_at",
    header: "Created at",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
        {formatArDateTime(row.original.created_at)}
      </span>
    ),
    size: 140,
    minSize: 120,
  },
  ...(actions.sync
    ? [
        {
          id: "accounting_sync",
          // Named as on every list — the platform is on hover ("In QuickBooks as #57").
          header: "Sync",
          cell: ({ row }) => (
            <AccountingSyncBadge
              sync={row.original.accounting_sync}
              variant="dot"
              emptyLabel="Not synced"
            />
          ),
          size: 156,
          minSize: 132,
          enableSorting: false,
        } satisfies ColumnDef<ArLoadPaymentRead>,
      ]
    : []),
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const payment = row.original;
      const label = money(payment.amount);
      const onSync = actions.sync?.onSync;
      return (
        <div className="flex items-center justify-end gap-0.5">
          {onSync ? (
            <AccountingSyncButton
              variant="ghost"
              disabled={actions.isBusy}
              onSync={() => onSync(payment)}
            />
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={`Edit payment ${label}`}
            disabled={actions.isBusy}
            onClick={() => actions.onEdit(payment)}
          >
            <Pencil className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 hover:bg-destructive/10"
            aria-label={`Delete payment ${label}`}
            disabled={actions.isBusy}
            onClick={() => actions.onDelete(payment)}
          >
            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
          </Button>
        </div>
      );
    },
    size: actions.sync?.onSync ? 120 : 88,
    minSize: actions.sync?.onSync ? 120 : 88,
    enableSorting: false,
    enableHiding: false,
  },
];
