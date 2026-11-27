"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { WaypointBrief } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { DataGridTable } from "@/shared/ui";
import { IconContainer, IconMarkerPin04 } from "@/shared/ui/icons";

import { formatArDate, formatArStatus } from "../lib/formatters";
import { ArInvoiceLineHeading } from "./ar-invoice-line-section";

/**
 * The line detail carries only the two ends of the route (`first_waypoint` /
 * `last_waypoint`), so a row is one of those — keyed by which end it is, since
 * `WaypointBrief` has no uuid of its own.
 */
type ArInvoiceLineWaypointRow = {
  id: "first" | "last";
  position: string;
  waypoint: WaypointBrief;
};

const dash = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
};

/** "123 Main St, Dallas, TX" — the flat address when present, city/state otherwise. */
const waypointAddress = (waypoint: WaypointBrief): string => {
  const full = waypoint.address?.trim();
  if (full) return full;
  const parts = [waypoint.address_line1, waypoint.city, waypoint.state, waypoint.postal_code]
    .map((part) => part?.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
};

/** "Aug 10, 2025 · 08:00" — the scheduled window's date with its time when set. */
const waypointSchedule = (date: string | null | undefined, time: string | null | undefined) => {
  const formattedDate = formatArDate(date ?? null);
  const trimmedTime = time?.trim();
  if (formattedDate === "—") return trimmedTime ? trimmedTime : "—";
  return trimmedTime ? `${formattedDate} · ${trimmedTime}` : formattedDate;
};

/**
 * Pickup or dropoff, as Figma draws it (2920:74879 / 2920:74889): a coloured
 * word behind its own glyph — a box for what is picked up, a map pin for where
 * it is dropped. The pair reads at a glance in a two-row table where a neutral
 * label would not.
 */
function StopTypeCell({ type, fallback }: { type: string | null | undefined; fallback: string }) {
  /* `type` is the API's own word ("pickup" / "dropoff"); `fallback` is which
     end of the route this row is, for a line that never named its type. */
  const label = type ? formatArStatus(type) : fallback;
  const isPickup = (type ?? fallback).toLowerCase().startsWith("pick");
  const Icon = isPickup ? IconContainer : IconMarkerPin04;

  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1.5 font-medium",
        isPickup ? "text-accent-orange" : "text-accent-blue",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
}

const WAYPOINT_COLUMNS: ColumnDef<ArInvoiceLineWaypointRow>[] = [
  {
    id: "position",
    header: "Stop type",
    /* No stop number here. `WaypointBrief.order` is 1-based and documented, but
       the invoice line comes back with it null, and `#undefined` dressed up as
       a fallback position was showing the row's end-of-route label as if it
       were the stop index. Which end it is, is what this column says. */
    cell: ({ row }) => (
      <StopTypeCell type={row.original.waypoint.type} fallback={row.original.position} />
    ),
    size: 160,
    minSize: 120,
    enableSorting: false,
  },
  {
    id: "name",
    header: "Place",
    cell: ({ row }) => (
      <span className="block truncate" title={row.original.waypoint.name ?? undefined}>
        {dash(row.original.waypoint.name)}
      </span>
    ),
    size: 220,
    minSize: 140,
    enableSorting: false,
  },
  {
    id: "address",
    header: "Address",
    cell: ({ row }) => {
      const address = waypointAddress(row.original.waypoint);
      return (
        <span className="block truncate" title={address === "—" ? undefined : address}>
          {address}
        </span>
      );
    },
    size: 360,
    minSize: 200,
    enableSorting: false,
  },
  {
    id: "scheduled_start",
    header: "Scheduled start",
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">
        {waypointSchedule(
          row.original.waypoint.scheduled_start_date,
          row.original.waypoint.scheduled_start_time,
        )}
      </span>
    ),
    size: 190,
    minSize: 150,
    enableSorting: false,
  },
  {
    id: "scheduled_end",
    header: "Scheduled end",
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">
        {waypointSchedule(
          row.original.waypoint.scheduled_end_date,
          row.original.waypoint.scheduled_end_time,
        )}
      </span>
    ),
    size: 190,
    minSize: 150,
    enableSorting: false,
  },
];

export type ArInvoiceLineWaypointsSectionProps = {
  /** Table id suffix — keeps two mounted lines from sharing column state. */
  loadUuid: string;
  firstWaypoint?: WaypointBrief | null;
  lastWaypoint?: WaypointBrief | null;
  /**
   * The line the ends come from is still loading — draws the skeleton instead
   * of flashing "no waypoints" at a load that is about to have two.
   */
  isLoading?: boolean;
};

/**
 * "Waypoints" band of the invoice-line page (Figma 2819:48653) — the load's
 * pickup and delivery as table rows, read-only.
 */
export function ArInvoiceLineWaypointsSection({
  loadUuid,
  firstWaypoint,
  lastWaypoint,
  isLoading = false,
}: ArInvoiceLineWaypointsSectionProps) {
  const rows = useMemo<ArInvoiceLineWaypointRow[]>(() => {
    const entries: ArInvoiceLineWaypointRow[] = [];
    if (firstWaypoint) entries.push({ id: "first", position: "Pickup", waypoint: firstWaypoint });
    if (lastWaypoint) entries.push({ id: "last", position: "Delivery", waypoint: lastWaypoint });
    return entries;
  }, [firstWaypoint, lastWaypoint]);

  return (
    <DataGridTable
      tableId={`ar-invoice-line-waypoints-${loadUuid}`}
      columns={WAYPOINT_COLUMNS}
      data={rows}
      getRowId={(row) => row.id}
      isLoading={isLoading}
      compactLayout
      virtualized={false}
      estimatedRowHeight={44}
      enableUserColumnPinLeft={false}
      enableUserColumnPinRight={false}
      autoHeight
      renderToolbarLeft={() => <ArInvoiceLineHeading>Waypoints</ArInvoiceLineHeading>}
      emptyState={
        <p className="px-1 py-6 text-sm text-label-secondary">
          This load has no waypoints on the invoice line.
        </p>
      }
    />
  );
}
