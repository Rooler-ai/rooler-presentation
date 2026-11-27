"use client";

import { useEffect } from "react";

import { SAFETY_TONE_DOT_COLOR } from "@/entities/safety";
import type { SafetyEventRow } from "@/shared/api/generated/models";
import { useTableLayoutStore } from "@/shared/stores/table-layout.store";
import { EntityLink, StatusBadge, TruncatedText } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { type SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import {
  LOCATION_NOT_REPORTED,
  alertLine,
  dismissalLine,
  eventLocationLabel,
  formatEventTime,
  formatScoreDelta,
  providerCoachingLabel,
  providerName,
} from "../lib/event-format";
import { reviewStatusTone } from "../model/review";

/** The app's empty cell (Trailers, Drivers). */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

/** A plain value at the grid's text size; an empty one (or the formatters' "—") reads as a blank. */
const textCell = (value: string | null | undefined) =>
  value?.trim() && value !== "—" ? <span className="truncate text-sm">{value}</span> : DASH;

/** Server text that can run long: one line, the rest in a tooltip. */
const longTextCell = (value: string | null | undefined) =>
  value?.trim() ? <TruncatedText className="text-sm">{value}</TruncatedText> : DASH;

/**
 * Column id → the list endpoint's sort field. A column sorts only when the
 * server's `query-config.sortable` lists its field (`withServerSortability`).
 */
export const SAFETY_EVENT_SORT_FIELDS: SortFieldMap = {
  status: "review_status",
  event: "event_type",
  driver: "driver.user.first_name",
  truck: "truck.truck_number",
  when: "occurred_at",
  where: "location",
  provider: "provider",
};

/** Columns kept in table settings but hidden until the viewer turns them on. */
export const SAFETY_EVENT_OPTIONAL_COLUMNS = [
  "provider",
  "provider_status",
  "alerts",
  "outcome",
] as const;

/**
 * Hides `ids` on a table the first time this browser shows it (or when a
 * column is new to its saved layout); after that the viewer's own choice in
 * table settings sticks. The grid has no default-hidden column option.
 */
export function useDefaultHiddenColumns(tableId: string, ids: readonly string[]) {
  const setTableConfig = useTableLayoutStore((s) => s.setTableConfig);
  useEffect(() => {
    const visibility = useTableLayoutStore.getState().tables[tableId]?.columnVisibility ?? {};
    const unseen = ids.filter((id) => visibility[id] === undefined);
    if (unseen.length === 0) return;
    setTableConfig(tableId, {
      columnVisibility: {
        ...visibility,
        ...Object.fromEntries(unseen.map((id) => [id, false])),
      },
    });
    // `ids` is a constant list per call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId, setTableConfig]);
}

export interface SafetyEventColumnDeps {
  /** The company's IANA zone; the viewer's when null. */
  timeZone: string | null;
  driverHref: (driverUuid: string) => string;
  truckHref: (truckUuid: string) => string;
  /** The driver tab leaves the Driver column out (the driver is implied). */
  withDriver: boolean;
}

/**
 * The events grid's columns, every field of a list row, one value each in the
 * app's table look: status (dot + label) · event · details · driver · truck ·
 * when · where · alerts · provider · provider status · score · dismissal ·
 * outcome. Driver and truck are links (they don't open the row); the row
 * itself opens the event dialog.
 */
export const getSafetyEventColumns = ({
  timeZone,
  driverHref,
  truckHref,
  withDriver,
}: SafetyEventColumnDeps): ColumnDef<SafetyEventRow>[] => [
  {
    id: "status",
    accessorKey: "status_label",
    header: "Status",
    size: 150,
    // Rooler's review status, the app's read-only status: a coloured dot + label.
    cell: ({ row }) =>
      row.original.status_label ? (
        <StatusBadge
          label={row.original.status_label}
          color={SAFETY_TONE_DOT_COLOR[reviewStatusTone(row.original.review_status)]}
          className="max-w-full overflow-hidden whitespace-nowrap"
        />
      ) : (
        DASH
      ),
  },
  {
    id: "event",
    accessorKey: "label",
    header: "Event",
    size: 180,
    minSize: 130,
    cell: ({ row }) => textCell(row.original.label),
  },
  {
    id: "details",
    accessorFn: (row) => row.detail ?? "",
    header: "Details",
    size: 220,
    minSize: 140,
    cell: ({ row }) => longTextCell(row.original.detail),
  },
  ...(withDriver
    ? [
        {
          id: "driver",
          accessorFn: (row: SafetyEventRow) => row.driver?.full_name ?? "",
          header: "Driver",
          size: 170,
          cell: ({ row }: { row: { original: SafetyEventRow } }) => {
            const driver = row.original.driver;
            return driver ? (
              <EntityLink href={driverHref(driver.uuid)}>{driver.full_name}</EntityLink>
            ) : (
              <span className="text-sm text-muted-foreground">Unassigned</span>
            );
          },
        } satisfies ColumnDef<SafetyEventRow>,
      ]
    : []),
  {
    id: "truck",
    accessorFn: (row) => row.truck?.truck_number ?? "",
    header: "Truck",
    size: 100,
    cell: ({ row }) => {
      const truck = row.original.truck;
      return truck ? (
        <EntityLink href={truckHref(truck.uuid)}>{truck.truck_number}</EntityLink>
      ) : (
        DASH
      );
    },
  },
  {
    id: "when",
    accessorKey: "occurred_at",
    header: "When",
    size: 170,
    cell: ({ row }) => textCell(formatEventTime(row.original.occurred_at, timeZone)),
  },
  {
    id: "where",
    accessorFn: (row) => eventLocationLabel(row.location),
    header: "Where",
    size: 220,
    cell: ({ row }) => {
      const location = eventLocationLabel(row.original.location);
      return location === LOCATION_NOT_REPORTED ? (
        <span className="truncate text-sm text-muted-foreground">{location}</span>
      ) : (
        longTextCell(location)
      );
    },
  },
  {
    id: "alerts",
    accessorFn: (row) => row.alert_count ?? 1,
    header: "Alerts",
    size: 90,
    cell: ({ row }) => {
      const count = row.original.alert_count ?? 1;
      const alerts = row.original.alerts ?? [];
      const value = <span className="text-sm tabular-nums">{count}</span>;
      if (alerts.length === 0) return value;
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="cursor-default underline decoration-dotted underline-offset-2">
              {value}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-80">
            <ul className="flex flex-col gap-0.5">
              {alerts.map((alert) => (
                <li key={alert.uuid}>{alertLine(alert, timeZone)}</li>
              ))}
            </ul>
          </TooltipContent>
        </Tooltip>
      );
    },
  },
  {
    id: "provider",
    accessorFn: (row) => providerName(row.provider),
    header: "Provider",
    size: 120,
    cell: ({ row }) => textCell(providerName(row.original.provider)),
  },
  {
    id: "provider_status",
    accessorFn: (row) => providerCoachingLabel(row.provider_coaching_status),
    header: "Provider status",
    size: 160,
    // The provider's own coaching state — display only; Rooler's review is Status.
    cell: ({ row }) => textCell(providerCoachingLabel(row.original.provider_coaching_status)),
  },
  {
    id: "score",
    accessorFn: (row) => row.score_points ?? null,
    header: "Score",
    size: 100,
    cell: ({ row }) => {
      const score = formatScoreDelta(row.original.score_points);
      return score === "—" ? DASH : <span className="truncate text-sm tabular-nums">{score}</span>;
    },
  },
  {
    id: "dismissal",
    accessorFn: (row) => row.dismissal_gives_back ?? null,
    header: "Dismissal",
    size: 150,
    // What dismissing gives back to the score ("3 if dismissed"), or gave ("3 back").
    cell: ({ row }) =>
      textCell(
        dismissalLine(
          row.original.dismissal_gives_back,
          row.original.review_status === "dismissed",
        ),
      ),
  },
  {
    id: "outcome",
    accessorFn: (row) => row.outcome ?? "",
    header: "Outcome",
    size: 260,
    cell: ({ row }) => longTextCell(row.original.outcome),
  },
];
