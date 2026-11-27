"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { DriverPayrollLineTotals } from "@/shared/api/generated/models";
import { Loader2, Trash2 } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";

import type { AccessoryLineRow } from "../../model/accessory-line";
import { formatApMoney } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";
import { FooterLabel, FooterValue } from "./footer-cells";

export interface AccessoryLineColumnActions {
  editable: boolean;
  /**
   * Settlement totals (`GET /driver-payroll-lines/{uuid}/totals`). When given,
   * the grid grows a totals row. Server-side figures rather than a sum of the
   * loaded rows, so the row stays right past the list's page limit.
   */
  totals?: DriverPayrollLineTotals | null;

  busy: boolean;
  onToggleInclude: (row: AccessoryLineRow) => void;
  onDelete: (row: AccessoryLineRow) => void;
}

export function getAccessoryLineColumns({
  editable,
  totals,
  busy,
  onToggleInclude,
  onDelete,
}: AccessoryLineColumnActions): ColumnDef<AccessoryLineRow>[] {
  const columns: ColumnDef<AccessoryLineRow>[] = [
    {
      id: "description",
      footer: () => (totals ? <FooterLabel>Total</FooterLabel> : null),
      accessorKey: "description",
      header: () => <ColumnHeader label="Description" />,
      cell: ({ row }) => <span className="font-medium">{row.original.description ?? "—"}</span>,
      size: 240,
      minSize: 160,
    },
    {
      id: "is_included",
      accessorKey: "is_included",
      header: () => <ColumnHeader label="Status" />,
      cell: ({ row }) => (
        <Badge variant="outline" className="text-[10px] uppercase">
          {row.original.is_included ? "Included" : "Pending"}
        </Badge>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "adds_to_rate",
      accessorKey: "adds_to_rate",
      header: () => <ColumnHeader label="Billed" />,
      // Whether the broker is billed for it — decided at creation, and it does
      // not follow from the driver's cut: a goodwill payment bills nobody.
      cell: ({ row }) => (
        <Badge variant="outline" className="text-[10px] uppercase">
          {row.original.adds_to_rate ? "Billed" : "Absorbed"}
        </Badge>
      ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "amount",
      accessorKey: "amount",
      header: () => <ColumnHeader label="Value" />,
      // What the accessorial is worth. `amount` used to be the driver's pay;
      // that is `driver_amount` now, and the two differ whenever the company
      // keeps part of it.
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatApMoney(row.original.amount)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "driver_amount",
      accessorKey: "driver_amount",
      header: () => <ColumnHeader label="Driver pay" />,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatApMoney(row.original.driver_amount)}
        </span>
      ),
      // `totals.accessories` is what payroll pays, so it belongs under the
      // driver's cut — under Value it would sum a different quantity.
      footer: () =>
        totals ? <FooterValue>{formatApMoney(totals.accessories)}</FooterValue> : null,
      size: 130,
      minSize: 110,
    },
  ];

  if (editable) {
    columns.push({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="outline"
            size="sm"
            className="h-7"
            disabled={busy}
            onClick={() => onToggleInclude(row.original)}
          >
            {busy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            {row.original.is_included ? "Exclude" : "Include"}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
            aria-label="Remove accessory"
            disabled={busy}
            onClick={() => onDelete(row.original)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
      size: 150,
      minSize: 140,
      enableSorting: false,
      enableHiding: false,
    });
  }

  return columns;
}
