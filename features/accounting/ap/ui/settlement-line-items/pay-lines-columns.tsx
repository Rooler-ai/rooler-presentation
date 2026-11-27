"use client";

import { formatQuantityRate } from "@/shared/schemas";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { DriverPayrollLineTotals } from "@/shared/api/generated/models";
import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";

import { payLineBalanceProgress, payLineTypeLabel, type PayLineRow } from "../../model/pay-line";

import { formatApMoney } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";
import { FooterLabel, FooterValue } from "./footer-cells";

export interface PayLineColumnActions {
  editable: boolean;
  /**
   * Settlement totals (`GET /driver-payroll-lines/{uuid}/totals`). When given,
   * the grid grows a totals row. Server-side figures rather than a sum of the
   * loaded rows, so the row stays right past the list's page limit.
   */
  totals?: DriverPayrollLineTotals | null;

  onEdit: (row: PayLineRow) => void;
  onDelete: (row: PayLineRow) => void;
}

export function getPayLineColumns({
  editable,
  totals,
  onEdit,
  onDelete,
}: PayLineColumnActions): ColumnDef<PayLineRow>[] {
  const columns: ColumnDef<PayLineRow>[] = [
    {
      id: "financial_type",
      footer: () => (totals ? <FooterLabel>Total</FooterLabel> : null),
      accessorKey: "financialType",
      header: () => <ColumnHeader label="Type" />,
      cell: ({ row }) => (
        <span className="truncate text-sm text-muted-foreground">
          {payLineTypeLabel(row.original) ?? "—"}
        </span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "description",
      accessorKey: "description",
      header: () => <ColumnHeader label="Description" />,
      cell: ({ row }) => {
        // A balance disbursement says where it is in the account's schedule —
        // "3 of 12 · $1,500 left" — from context already on the line.
        const progress = payLineBalanceProgress(row.original);
        return (
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-muted-foreground">
              {row.original.description ?? "—"}
            </span>
            {progress ? (
              <span className="truncate text-xs text-label-tertiary">{progress}</span>
            ) : null}
          </div>
        );
      },
      size: 240,
      minSize: 160,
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
      footer: () => (totals ? <FooterValue>{formatApMoney(totals.other_pays)}</FooterValue> : null),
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
            aria-label="Edit pay line"
            onClick={() => onEdit(row.original)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
            aria-label="Delete pay line"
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
