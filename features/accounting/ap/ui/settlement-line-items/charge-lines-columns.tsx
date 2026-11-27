"use client";

import { formatQuantityRate } from "@/shared/schemas";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";

import { chargeLineTypeLabel, type ChargeLineRow } from "../../model/charge-line";

import { formatApMoney } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";
import { FooterLabel, FooterValue } from "./footer-cells";

export interface ChargeLineColumnActions {
  editable: boolean;
  /**
   * Sum of the rows shown here. Not the settlement's `total_deductions` — that
   * also counts the recurring-seeded lines, which live on their own tab.
   */
  total?: string | null;

  onEdit: (row: ChargeLineRow) => void;
  onDelete: (row: ChargeLineRow) => void;
}

export function getChargeLineColumns({
  editable,
  total,
  onEdit,
  onDelete,
}: ChargeLineColumnActions): ColumnDef<ChargeLineRow>[] {
  const columns: ColumnDef<ChargeLineRow>[] = [
    {
      id: "category",
      footer: () => (total != null ? <FooterLabel>Total</FooterLabel> : null),
      accessorFn: (row) => chargeLineTypeLabel(row) ?? "",
      header: () => <ColumnHeader label="Type" />,
      // A balance-recovery line carries `financial_type: null` on purpose — its
      // type would be category `balance`, which a charge line may not hold — so
      // the label falls through to the account or template that produced it.
      cell: ({ row }) => (
        <span className="truncate text-sm text-muted-foreground">
          {chargeLineTypeLabel(row.original) ?? "—"}
        </span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "description",
      accessorKey: "description",
      header: () => <ColumnHeader label="Description" />,
      cell: ({ row }) => <span className="font-medium">{row.original.description ?? "—"}</span>,
      size: 240,
      minSize: 160,
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: () => <ColumnHeader label="Notes" />,
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.notes ?? "—"}</span>,
      size: 220,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "amount",
      accessorKey: "amount",
      header: () => <ColumnHeader label="Amount" />,
      cell: ({ row }) => {
        const rate = formatQuantityRate(row.original.amount, row.original.quantity);
        return (
          <div className="flex min-w-0 flex-col">
            <span className="font-medium tabular-nums">{formatApMoney(row.original.amount)}</span>
            {rate ? <span className="text-xs text-label-tertiary">{rate}</span> : null}
          </div>
        );
      },
      footer: () => (total != null ? <FooterValue>{formatApMoney(total)}</FooterValue> : null),
      size: 120,
      minSize: 100,
    },
  ];

  if (editable) {
    columns.push({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground"
            aria-label="Edit charge"
            onClick={() => onEdit(row.original)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
            aria-label="Delete charge"
            onClick={() => onDelete(row.original)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
      size: 90,
      minSize: 90,
      enableSorting: false,
      enableHiding: false,
    });
  }

  return columns;
}
