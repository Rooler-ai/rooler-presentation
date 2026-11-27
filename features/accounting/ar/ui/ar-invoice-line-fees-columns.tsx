import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import type { ArLoadFeeRead } from "@/shared/api/generated/models";

import { formatArDateTime, formatArMoney } from "../lib/formatters";

const money = (value: string | null | undefined) =>
  value != null && value !== "" ? formatArMoney(value) : "—";

const dash = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
};

export type ArInvoiceLineFeesColumnActions = {
  isBusy: boolean;
  onEdit: (fee: ArLoadFeeRead) => void;
  onDelete: (fee: ArLoadFeeRead) => void;
};

export const getArInvoiceLineFeesColumns = (
  actions: ArInvoiceLineFeesColumnActions,
): ColumnDef<ArLoadFeeRead>[] => [
  {
    id: "name",
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <span className="block max-w-[160px] truncate font-medium">{row.original.name}</span>
    ),
    size: 140,
    minSize: 100,
  },
  {
    id: "description",
    accessorKey: "description",
    header: "Description",
    cell: ({ row }) => (
      <span
        className="block max-w-[180px] truncate text-muted-foreground"
        title={row.original.description?.trim() || undefined}
      >
        {dash(row.original.description)}
      </span>
    ),
    size: 160,
    minSize: 100,
  },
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
    id: "include_on_invoice",
    accessorKey: "include_on_invoice",
    header: "Include on invoice",
    cell: ({ row }) =>
      row.original.include_on_invoice ? (
        <Badge variant="default" className="text-xs font-normal">
          Yes
        </Badge>
      ) : (
        <Badge variant="secondary" className="text-xs font-normal">
          No
        </Badge>
      ),
    size: 130,
    minSize: 120,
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
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const fee = row.original;
      return (
        <div className="flex items-center justify-end gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={`Edit ${fee.name}`}
            disabled={actions.isBusy}
            onClick={() => actions.onEdit(fee)}
          >
            <Pencil className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 hover:bg-destructive/10"
            aria-label={`Delete ${fee.name}`}
            disabled={actions.isBusy}
            onClick={() => actions.onDelete(fee)}
          >
            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
          </Button>
        </div>
      );
    },
    size: 88,
    minSize: 88,
    enableSorting: false,
    enableHiding: false,
  },
];
