"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { PayrollAccessoryLineRead } from "@/shared/api/generated/models";

import { formatApDate, formatApMoney } from "../../lib/formatters";

const MutedCell = ({ value }: { value: string | null | undefined }) => (
  <span className="min-w-0 truncate text-muted-foreground">{value || "—"}</span>
);

/**
 * Pending accessory lines for the "Add accessory" picker — what the accessorial
 * is, which load and trip earned it, and the money split, straight off
 * `GET /accessory-lines`.
 */
export function getPendingAccessoryColumns(
  onOpenLoad: (loadUuid: string) => void,
): ColumnDef<PayrollAccessoryLineRead>[] {
  return [
    {
      id: "load",
      accessorFn: (row) => row.load.load_number ?? "",
      header: "Load",
      cell: ({ row }) => {
        const { load } = row.original;
        return (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpenLoad(load.uuid);
            }}
            className="block max-w-full truncate text-left font-medium text-primary hover:underline"
          >
            {load.load_number || `Load ${load.uuid.slice(0, 8)}`}
          </button>
        );
      },
      size: 160,
      minSize: 120,
      enableHiding: false,
    },
    {
      id: "trip_id",
      accessorFn: (row) => row.trip?.internal_id ?? "",
      header: "Trip #",
      cell: ({ getValue }) => <MutedCell value={getValue() as string} />,
      size: 110,
      minSize: 90,
    },
    {
      id: "financial_type",
      accessorFn: (row) => row.financial_type?.name ?? "",
      header: "Type",
      cell: ({ getValue }) => (
        <span className="min-w-0 truncate">{(getValue() as string) || "—"}</span>
      ),
      size: 170,
      minSize: 130,
    },
    {
      id: "description",
      accessorFn: (row) => row.description ?? "",
      header: "Description",
      cell: ({ getValue }) => <MutedCell value={getValue() as string} />,
      size: 240,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "amount",
      accessorFn: (row) => row.amount,
      header: "Value",
      // What the accessorial is worth; the driver's cut is the next column.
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
      accessorFn: (row) => row.driver_amount ?? row.amount,
      header: "Driver pay",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatApMoney(row.original.driver_amount ?? row.original.amount)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "adds_to_rate",
      accessorFn: (row) => (row.adds_to_rate ? 1 : 0),
      header: "Billed",
      cell: ({ row }) => <MutedCell value={row.original.adds_to_rate ? "Billed" : "Absorbed"} />,
      size: 110,
      minSize: 90,
    },
    {
      id: "created_at",
      accessorFn: (row) => row.created_at,
      header: "Created",
      cell: ({ row }) => <MutedCell value={formatApDate(row.original.created_at)} />,
      size: 120,
      minSize: 100,
    },
  ];
}
