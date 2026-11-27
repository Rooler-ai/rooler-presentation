"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { FuelTransactionRead, TollTransactionRead } from "@/shared/api/generated/models";

import { formatApDate, formatApMoney } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";

const text = (value: string | null | undefined) => (
  <span className="block truncate text-sm">{value?.trim() || "—"}</span>
);

const place = (city: string | null | undefined, state: string | null | undefined) =>
  [city, state]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ") || null;

/**
 * Fuel purchases awaiting a decision on this settlement.
 *
 * `post_date` leads because it is what payroll matches a charge to a run by —
 * `transaction_at` (when the pump ran) can fall in a different window, so
 * showing it first would invite charging rows onto the wrong settlement.
 */
export function getFuelTransactionColumns(): ColumnDef<FuelTransactionRead, unknown>[] {
  return [
    {
      id: "post_date",
      accessorKey: "post_date",
      header: () => <ColumnHeader label="Posted" />,
      cell: ({ row }) => text(formatApDate(row.original.post_date)),
      size: 120,
      minSize: 100,
    },
    {
      id: "station",
      header: () => <ColumnHeader label="Station" />,
      cell: ({ row }) => {
        const where = place(row.original.city, row.original.state);
        return (
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm">{row.original.station_name?.trim() || "—"}</span>
            {where ? <span className="truncate text-xs text-label-tertiary">{where}</span> : null}
          </div>
        );
      },
      size: 200,
      minSize: 150,
    },
    {
      id: "product",
      accessorKey: "product",
      header: () => <ColumnHeader label="Product" />,
      cell: ({ row }) => text(row.original.product),
      size: 120,
      minSize: 90,
    },
    {
      id: "quantity",
      accessorKey: "quantity",
      header: () => <ColumnHeader label="Gallons" />,
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.quantity ? Number(row.original.quantity).toFixed(2) : "—"}
        </span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "card_number",
      accessorKey: "card_number",
      header: () => <ColumnHeader label="Card" />,
      cell: ({ row }) => text(row.original.card_number),
      size: 130,
      minSize: 100,
    },
    {
      id: "net_amount",
      accessorKey: "net_amount",
      header: () => <ColumnHeader label="Amount" />,
      // What the carrier was invoiced — the figure a charge-back uses.
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatApMoney(row.original.net_amount)}</span>
      ),
      size: 130,
      minSize: 110,
    },
  ];
}

/** Tolls awaiting a decision on this settlement. Same posting-date rule as fuel. */
export function getTollTransactionColumns(): ColumnDef<TollTransactionRead, unknown>[] {
  return [
    {
      id: "post_date",
      accessorKey: "post_date",
      header: () => <ColumnHeader label="Posted" />,
      cell: ({ row }) => text(formatApDate(row.original.post_date)),
      size: 120,
      minSize: 100,
    },
    {
      id: "agency",
      accessorKey: "toll_agency",
      header: () => <ColumnHeader label="Agency" />,
      cell: ({ row }) => text(row.original.toll_agency),
      size: 170,
      minSize: 130,
    },
    {
      id: "exit_plaza",
      accessorKey: "exit_plaza",
      header: () => <ColumnHeader label="Plaza" />,
      cell: ({ row }) => text(row.original.exit_plaza),
      size: 200,
      minSize: 150,
    },
    {
      id: "plate_number",
      accessorKey: "plate_number",
      header: () => <ColumnHeader label="Plate" />,
      cell: ({ row }) => text(row.original.plate_number),
      size: 130,
      minSize: 100,
    },
    {
      id: "truck",
      header: () => <ColumnHeader label="Truck" />,
      cell: ({ row }) => text(row.original.truck?.truck_number),
      size: 120,
      minSize: 90,
    },
    {
      id: "toll_charge",
      accessorKey: "toll_charge",
      header: () => <ColumnHeader label="Amount" />,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatApMoney(row.original.toll_charge)}</span>
      ),
      size: 130,
      minSize: 110,
    },
  ];
}
