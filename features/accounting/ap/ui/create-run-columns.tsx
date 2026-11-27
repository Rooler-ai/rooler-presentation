"use client";

import * as React from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { DispatcherPageLink, DriverPageLink, HintedLabel } from "@/shared/ui";
import { getDriverContractIndicatorLabel } from "@/shared/lib/driver-contract-indicators";
import type {
  DriverPayrollPreview,
  TripPayrollPreview,
  TripPayrollTotals,
  WaypointBrief,
} from "@/shared/api/generated/models";

import { StopCell } from "@/shared/ui/stop-cell";

import {
  formatApDate,
  formatApMiles,
  formatApMoney,
  formatApStatus,
  formatContractRate,
} from "../lib/formatters";

/**
 * Prefer the load's own identifiers, then the trip's human-facing `internal_id`
 * (e.g. `000042`). The uuid prefix is a last resort for trips created before
 * `internal_id` existed.
 */
const tripLabel = (preview: TripPayrollPreview): string =>
  preview.load?.load_number ||
  preview.load?.internal_id ||
  (preview.internal_id?.trim() ? `Trip ${preview.internal_id.trim()}` : null) ||
  `Trip ${preview.uuid.slice(0, 8)}`;

/**
 * `WaypointBrief` → the primitives the shared {@link StopCell} renders, so a trip
 * reads the same here as in the settlement's Trips table: a numbered badge next
 * to the place over its scheduled date.
 *
 * The date is the **scheduled appointment**, start before end — the same
 * fallback the `period` filter frames by, so an operator can see why a trip
 * landed in this window.
 */
const stopProps = (stop: WaypointBrief | null | undefined) => {
  const address = [stop?.city, stop?.state].filter(Boolean).join(", ") || stop?.name || null;
  return {
    order: stop?.order ?? null,
    address,
    date: formatApDate(stop?.scheduled_start_date ?? stop?.scheduled_end_date),
  };
};

const MutedCell = ({ value }: { value: string | null | undefined }) => (
  <span className="min-w-0 truncate text-muted-foreground">{value || "—"}</span>
);

/**
 * One money figure from the trip's `totals` — the whole trip across all of its
 * drivers, not one driver's share (a team trip splits it in `drivers[]`).
 * Linehaul comes from the trip's frozen contract snapshot, so it matches what
 * generation will pay.
 */
const tripPayColumn = (
  key: keyof TripPayrollTotals,
  header: string,
): ColumnDef<TripPayrollPreview> => ({
  id: `totals_${key}`,
  accessorFn: (row) => row.totals?.[key] ?? null,
  header,
  cell: ({ row }) => {
    const value = row.original.totals?.[key];
    return <span className="tabular-nums">{value != null ? formatApMoney(value) : "—"}</span>;
  },
  size: 130,
  minSize: 100,
});

export function getCreateRunTripColumns(
  onOpenLoad: (loadUuid: string) => void,
): ColumnDef<TripPayrollPreview>[] {
  return [
    {
      id: "load",
      accessorFn: (row) => tripLabel(row),
      header: "Load / Trip",
      cell: ({ row }) => {
        // A row is a trip now — its `uuid` is the trip's, the load sits in `load`.
        const loadUuid = row.original.load?.uuid;
        const label = tripLabel(row.original);
        // The load number itself is the link (project convention), rather than a
        // separate hover "Open" button.
        if (!loadUuid) return <span className="font-medium">{label}</span>;
        return (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpenLoad(loadUuid);
            }}
            className="block max-w-full truncate text-left font-medium text-primary hover:underline"
          >
            {label}
          </button>
        );
      },
      size: 170,
      minSize: 130,
      enableHiding: false,
    },
    {
      id: "trip_id",
      accessorFn: (row) => row.internal_id ?? "",
      header: "Trip #",
      cell: ({ getValue }) => <MutedCell value={getValue() as string} />,
      size: 110,
      minSize: 90,
    },
    {
      id: "trip_status",
      accessorFn: (row) => row.trip_status ?? "",
      header: "Trip status",
      cell: ({ row }) => (
        <MutedCell
          value={row.original.trip_status ? formatApStatus(row.original.trip_status) : null}
        />
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "is_tonu",
      accessorFn: (row) => (row.is_tonu ? 1 : 0),
      header: "TONU",
      // Truck ordered, not used — still paid, so it's worth spotting before picking.
      cell: ({ row }) =>
        row.original.is_tonu ? (
          <span className="text-accent-orange">TONU</span>
        ) : (
          <MutedCell value={null} />
        ),
      size: 90,
      minSize: 70,
    },
    {
      id: "on_hold",
      accessorFn: (row) => (row.load?.on_hold ? 1 : 0),
      header: "On hold",
      cell: ({ row }) =>
        row.original.load?.on_hold ? (
          <span className="text-accent-orange">On hold</span>
        ) : (
          <MutedCell value={null} />
        ),
      size: 100,
      minSize: 80,
    },
    {
      id: "drivers",
      accessorFn: (row) =>
        (row.drivers ?? [])
          .slice()
          .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
          .map((driver) => driver.name)
          .join(", "),
      header: "Drivers",
      cell: ({ getValue }) => (
        <span className="min-w-0 truncate">{(getValue() as string) || "—"}</span>
      ),
      size: 200,
      minSize: 150,
    },
    {
      id: "dispatcher",
      accessorFn: (row) => row.dispatcher?.user?.full_name ?? "",
      header: "Dispatcher",
      cell: ({ row }) =>
        row.original.dispatcher?.user?.full_name?.trim() ? (
          <DispatcherPageLink
            dispatcherUuid={row.original.dispatcher.uuid}
            name={row.original.dispatcher.user?.full_name}
            className="truncate"
          />
        ) : (
          <MutedCell value="" />
        ),
      size: 170,
      minSize: 130,
    },
    {
      id: "truck",
      accessorFn: (row) => row.truck?.number ?? "",
      header: "Truck",
      cell: ({ getValue }) => <MutedCell value={getValue() as string} />,
      size: 100,
      minSize: 80,
    },
    {
      id: "trailer",
      accessorFn: (row) => row.trailer?.number ?? "",
      header: "Trailer",
      cell: ({ getValue }) => <MutedCell value={getValue() as string} />,
      size: 100,
      minSize: 80,
    },
    {
      id: "broker",
      accessorFn: (row) => row.broker?.name ?? "",
      header: "Broker",
      cell: ({ getValue }) => <MutedCell value={getValue() as string} />,
      size: 190,
      minSize: 140,
    },
    {
      id: "pickup",
      accessorFn: (row) =>
        row.first_waypoint?.scheduled_start_date ?? row.first_waypoint?.scheduled_end_date ?? "",
      header: "Pickup",
      cell: ({ row }) => <StopCell {...stopProps(row.original.first_waypoint)} tone="pickup" />,
      size: 240,
      minSize: 180,
    },
    {
      id: "delivery",
      accessorFn: (row) =>
        row.last_waypoint?.scheduled_start_date ?? row.last_waypoint?.scheduled_end_date ?? "",
      header: "Delivery",
      cell: ({ row }) => <StopCell {...stopProps(row.original.last_waypoint)} tone="delivery" />,
      size: 240,
      minSize: 180,
    },
    {
      id: "miles",
      accessorFn: (row) => row.total_miles ?? null,
      header: "Miles",
      cell: ({ row }) => {
        const miles = row.original.total_miles;
        return <span className="tabular-nums">{miles != null ? formatApMiles(miles) : "—"}</span>;
      },
      size: 110,
      minSize: 90,
    },
    {
      id: "loaded_miles",
      accessorFn: (row) => row.loaded_miles ?? null,
      header: "Loaded miles",
      cell: ({ row }) => {
        const miles = row.original.loaded_miles;
        return <span className="tabular-nums">{miles != null ? formatApMiles(miles) : "—"}</span>;
      },
      size: 130,
      minSize: 100,
    },
    {
      id: "empty_miles",
      accessorFn: (row) => row.empty_miles ?? null,
      header: "Empty miles",
      cell: ({ row }) => {
        const miles = row.original.empty_miles;
        return <span className="tabular-nums">{miles != null ? formatApMiles(miles) : "—"}</span>;
      },
      size: 130,
      minSize: 100,
    },
    {
      id: "trip_gross",
      accessorFn: (row) => row.trip_gross ?? null,
      header: "Trip gross",
      // This trip's own revenue, and what a percentage contract takes its cut
      // from. It replaced `load.rate`, which was the whole load's broker gross
      // — a hand-off reported the full rate on every leg. Null until the
      // dispatcher sets one; generation then falls back to the load's rate.
      cell: ({ row }) => {
        const gross = row.original.trip_gross;
        return (
          <span className="font-medium tabular-nums">
            {gross != null ? formatApMoney(gross) : "—"}
          </span>
        );
      },
      size: 130,
      minSize: 110,
    },
    tripPayColumn("linehaul_pay", "Linehaul pay"),
    tripPayColumn("accessorials", "Accessorials"),
    tripPayColumn("other_pay", "Other pay"),
    tripPayColumn("deductions", "Deductions"),
    tripPayColumn("net_pay", "Net pay"),
    {
      id: "created_by",
      accessorFn: (row) => row.created_by?.full_name ?? "",
      header: "Created by",
      cell: ({ getValue }) => <MutedCell value={getValue() as string} />,
      size: 170,
      minSize: 130,
    },
    {
      id: "availability",
      accessorFn: (row) => (row.is_available === false ? 0 : 1),
      header: "Availability",
      // Only meaningful once "Only available trips" is off — otherwise every row
      // returned is available and this reads as a no-op column.
      cell: ({ row }) =>
        row.original.is_available === false ? (
          <span className="truncate text-accent-orange">Already payrolled</span>
        ) : (
          <MutedCell value="Available" />
        ),
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
  ];
}

/**
 * A driver's pending money for the window. Sums lines that already exist —
 * recurring deductions and balance installments only become lines when the run
 * is created, so they are not in these figures.
 */
const driverPayColumn = (
  key: "accessorials" | "other_pay" | "deductions",
  header: string,
): ColumnDef<DriverPayrollPreview> => ({
  id: key,
  accessorFn: (row) => row[key] ?? null,
  header,
  cell: ({ row }) => {
    const value = row.original[key];
    return <span className="tabular-nums">{value != null ? formatApMoney(value) : "—"}</span>;
  },
  size: 130,
  minSize: 100,
});

/**
 * Candidate drivers for a run, from `GET /payroll-runs/drivers`.
 *
 * What these columns answer is the question the screen actually asks — what
 * did this driver move, can they be paid, and are they already on another run.
 * The endpoint no longer returns the driver's own status; whether they have an
 * active contract (the Contract column) is what decides if they can be paid.
 */
export function getCreateRunDriverColumns(): ColumnDef<DriverPayrollPreview>[] {
  return [
    {
      id: "driver",
      accessorFn: (row) => row.full_name,
      header: "Driver",
      cell: ({ row }) => (
        <DriverPageLink
          driverUuid={row.original.uuid}
          name={row.original.full_name || "Unnamed driver"}
        />
      ),
      size: 240,
      minSize: 180,
      enableHiding: false,
    },
    {
      id: "contract_type",
      accessorFn: (row) => row.contract?.contract_type ?? "",
      header: "Contract",
      // No active contract means generation raises a settlement with no load pay
      // — worth seeing before you pick them, not after.
      cell: ({ row }) =>
        row.original.contract?.has_active_contract ? (
          <MutedCell value={getDriverContractIndicatorLabel(row.original.contract.contract_type)} />
        ) : (
          <span className="text-accent-orange">No active contract</span>
        ),
      size: 180,
      minSize: 140,
    },
    {
      id: "rate",
      accessorFn: (row) => row.contract?.rate_value ?? "",
      header: "Rate",
      cell: ({ row }) => (
        <MutedCell
          value={formatContractRate(
            row.original.contract?.rate_type,
            row.original.contract?.rate_value,
          )}
        />
      ),
      size: 120,
      minSize: 90,
    },
    {
      id: "hold_weeks",
      accessorFn: (row) => row.contract?.hold_weeks ?? null,
      header: "Hold weeks",
      // Null on an active contract means the company's default hold applies —
      // not "no hold".
      cell: ({ row }) => {
        const { contract } = row.original;
        const weeks = contract?.hold_weeks;
        return (
          <MutedCell
            value={weeks != null ? String(weeks) : contract?.has_active_contract ? "Default" : null}
          />
        );
      },
      size: 120,
      minSize: 90,
    },
    {
      id: "trip_count",
      accessorFn: (row) => row.trip_count ?? 0,
      header: "Trips",
      cell: ({ row }) => <span className="tabular-nums">{row.original.trip_count ?? 0}</span>,
      size: 90,
      minSize: 80,
    },
    {
      id: "load_count",
      accessorFn: (row) => row.load_count ?? 0,
      header: "Loads",
      cell: ({ row }) => <span className="tabular-nums">{row.original.load_count ?? 0}</span>,
      size: 90,
      minSize: 80,
    },
    {
      id: "linehaul_total",
      accessorFn: (row) => row.linehaul_total ?? "0",
      // Σ of the by-trip list's `linehaul_pay`, so it carries that name. NOT
      // "trip gross": over there that means the trip's own revenue, and one
      // term cannot mean both.
      header: "Linehaul pay",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatApMoney(row.original.linehaul_total ?? "0")}</span>
      ),
      size: 140,
      minSize: 110,
    },
    driverPayColumn("accessorials", "Accessorials"),
    driverPayColumn("other_pay", "Other pay"),
    driverPayColumn("deductions", "Deductions"),
    {
      id: "net_pay",
      accessorFn: (row) => row.net_pay ?? "0",
      // Worth saying out loud: recurring deductions and balance installments
      // only become lines at generation, so the settled figure can come out
      // lower than this.
      header: () => (
        <HintedLabel hint="Trip gross + accessorials + other pay − deductions, on what is known now. Recurring deductions and balance installments are raised when the run is generated, so the settled figure can be lower.">
          Net pay
        </HintedLabel>
      ),
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatApMoney(row.original.net_pay ?? "0")}
        </span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "availability",
      accessorFn: (row) => (row.is_available === false ? 0 : 1),
      header: "Availability",
      // Overlap, not exact dates: a run for 07-30→08-05 and one for 07-27→08-02
      // share four days, so the driver is already being paid for part of this.
      cell: ({ row }) =>
        row.original.is_available === false ? (
          <span className="truncate text-accent-orange">
            On{" "}
            {row.original.existing_payroll_line?.run_settlement_number ??
              row.original.existing_payroll_line?.statement_number ??
              "another run"}
          </span>
        ) : (
          <MutedCell value="Available" />
        ),
      size: 190,
      minSize: 140,
      enableSorting: false,
    },
  ];
}
