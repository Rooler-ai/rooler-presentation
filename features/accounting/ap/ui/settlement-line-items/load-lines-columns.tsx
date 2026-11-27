"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { DriverPayrollLineTotals } from "@/shared/api/generated/models";
import { StopCell } from "@/shared/ui/stop-cell";
import type { LoadLineRow, LoadLineStop } from "../../model/load-line";
import { formatPayRateBreakdown } from "@/shared/lib/pay-rate-breakdown";

import { formatApDate, formatApMiles, formatApMoney } from "../../lib/formatters";
import { Button } from "@/shared/ui/components/button";

import { ColumnHeader } from "../column-header";
import { FooterLabel, FooterValue } from "./footer-cells";

/** `LoadLineStop` → the primitives the shared {@link StopCell} renders. */
const stopProps = (stop: LoadLineStop | null) => ({
  order: stop?.order ?? null,
  address: stop?.address ?? null,
  date: formatApDate(stop?.scheduledDate ?? null),
});

export type LoadLineColumnsActions = {
  /** Открыть detail груза (навигация на страницу `/loads/{loadUuid}`). */
  onOpenLoad?: (loadUuid: string) => void;
  /** Open the recalculate dialog for a line. Omit while the run is not pending. */
  onRecalculate?: (line: LoadLineRow) => void;
  /**
   * Settlement totals (`GET /driver-payroll-lines/{uuid}/totals`). When given,
   * the grid grows a totals row. Server-side figures rather than a sum of the
   * loaded rows, so the row stays right past the list's page limit.
   */
  totals?: DriverPayrollLineTotals | null;
};
/** Detaching trips is a bulk action on selected rows (see LoadLinesSection); the
 * only per-row action is opening the load detail (`onOpenLoad`). */
export function getLoadLineColumns(actions?: LoadLineColumnsActions): ColumnDef<LoadLineRow>[] {
  const openLoad = actions?.onOpenLoad;
  const totals = actions?.totals;
  const onRecalculate = actions?.onRecalculate;
  return [
    {
      id: "load_number",
      footer: () =>
        totals ? (
          <FooterLabel>
            {totals.trips_count} {totals.trips_count === 1 ? "trip" : "trips"}
          </FooterLabel>
        ) : null,
      accessorKey: "load_number",
      header: () => <ColumnHeader label="Load #" />,
      cell: ({ row }) => {
        const label = row.original.load_number ?? "—";
        const loadUuid = row.original.load_uuid;

        if (!openLoad || !loadUuid) {
          return <span className="font-medium">{label}</span>;
        }

        // The load number itself is the link (project convention) — no hover
        // "Open" button. Mirrors the loads/live-board load-number cell.
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openLoad(loadUuid);
            }}
            className="block truncate text-left font-medium text-primary hover:underline"
          >
            {label}
          </button>
        );
      },
      size: 130,
      minSize: 100,
    },
    {
      id: "pickup",
      header: () => <ColumnHeader label="Pickup" />,
      cell: ({ row }) => <StopCell {...stopProps(row.original.pickup)} tone="pickup" />,
      size: 240,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "delivery",
      header: () => <ColumnHeader label="Delivery" />,
      cell: ({ row }) => <StopCell {...stopProps(row.original.delivery)} tone="delivery" />,
      size: 240,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "loaded_miles",
      accessorKey: "loaded_miles",
      header: () => <ColumnHeader label="Loaded" />,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatApMiles(row.original.loaded_miles)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "empty_miles",
      accessorKey: "empty_miles",
      header: () => <ColumnHeader label="Empty" />,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatApMiles(row.original.empty_miles)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "total_miles",
      accessorKey: "total_miles",
      header: () => <ColumnHeader label="Miles" />,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatApMiles(row.original.total_miles)}</span>
      ),
      footer: () =>
        totals ? <FooterValue>{formatApMiles(totals.total_miles)}</FooterValue> : null,
      size: 110,
      minSize: 90,
    },
    {
      id: "gross_rate",
      accessorKey: "gross_rate",
      header: () => <ColumnHeader label="Gross" />,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatApMoney(row.original.gross_rate)}</span>
      ),
      // `load_pay` is Σ gross_rate — what the loads bill, not the driver's pay.
      footer: () => (totals ? <FooterValue>{formatApMoney(totals.load_pay)}</FooterValue> : null),
      size: 120,
      minSize: 100,
    },
    {
      id: "pay_rate",
      accessorKey: "effective_rate_per_mile",
      header: () => <ColumnHeader label="Pay rate" />,
      // How the figure was reached, over what it works out to per mile. The API
      // sends method + inputs and no rendered sentence by design, so the line is
      // composed here — shared with the load-details earnings panel, which shows
      // the same thing for the same trip.
      cell: ({ row }) => {
        const breakdown = formatPayRateBreakdown({
          rateType: row.original.rateType,
          rateValue: row.original.rateValue,
          cpmRates: row.original.cpmRates,
          loadedMiles: row.original.loaded_miles,
          emptyMiles: row.original.empty_miles,
          totalMiles: row.original.total_miles,
          grossRate: row.original.gross_rate,
        });
        const effective = row.original.effective_rate_per_mile;
        const average = effective ? `${formatApMoney(effective)}/mi` : null;

        if (!breakdown) {
          return <span className="tabular-nums">{average ?? "—"}</span>;
        }

        return (
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate tabular-nums" title={breakdown}>
              {breakdown}
            </span>
            {/* Only worth repeating when it is not simply the rate above it. */}
            {average && row.original.rateType !== "cpm" ? (
              <span className="truncate text-xs tabular-nums text-label-tertiary">
                {average} avg
              </span>
            ) : null}
          </div>
        );
      },
      size: 260,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "driver_pay",
      accessorKey: "driver_pay",
      header: () => <ColumnHeader label="Driver pay" />,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatApMoney(row.original.driver_pay)}</span>
      ),
      // `total_trip_gross` is Σ driver_pay — the driver's cut of those loads.
      footer: () =>
        totals ? <FooterValue>{formatApMoney(totals.total_trip_gross)}</FooterValue> : null,
      size: 140,
      minSize: 120,
    },
    ...(onRecalculate
      ? [
          {
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            // Offered only on a pending run — the endpoint 409s otherwise, and a
            // corrected figure on a settled line would have nothing to reverse it.
            cell: ({ row }: { row: { original: LoadLineRow } }) => (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-md px-2 text-xs"
                  onClick={() => onRecalculate(row.original)}
                >
                  Recalculate
                </Button>
              </div>
            ),
            size: 130,
            minSize: 120,
            enableSorting: false,
            enableHiding: false,
          } as ColumnDef<LoadLineRow>,
        ]
      : []),
  ];
}
