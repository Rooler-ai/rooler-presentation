"use client";

import type { MouseEvent } from "react";

import {
  SAFETY_RECORD_SOURCE_META,
  SAFETY_TONE_DOT_COLOR,
  formatPoints,
  isSafetyRecordSource,
} from "@/entities/safety";
import type { InspectionListItem } from "@/shared/api/generated/models";
import {
  DriverPageLink,
  EntityLink,
  HoverPrefetchLink,
  TableStatusDot,
  TruncatedText,
} from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { formatBoardDay, formatClock } from "../../lib/dates";
import {
  dataQsCell,
  driverCell,
  levelNumber,
  outOfServiceCell,
  payCloseoutCell,
  resultPill,
  statusCell,
} from "../../lib/row-cells";
import type { BoardText } from "../../lib/tone";

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell (Trailers, Drivers). */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

/** A plain value at the grid's text size; an empty one reads as a blank. */
const textCell = (value: string | null | undefined) =>
  value?.trim() ? <span className="truncate text-sm">{value}</span> : DASH;

/** A count or points figure as the other tables show numbers. */
const numberCell = (value: string) =>
  value === "—" ? DASH : <span className="truncate text-sm tabular-nums">{value}</span>;

/**
 * The app's read-only status (`StatusBadge`'s dot + label), the label cut to
 * "…" with the whole line in a tooltip — the close-out lines run long.
 */
function StatusCell({ value }: { value: BoardText }) {
  if (!value.text) return DASH;
  const tone = value.tone === "secondary" ? "neutral" : value.tone;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <TableStatusDot color={SAFETY_TONE_DOT_COLOR[tone]} className="shrink-0" />
      <TruncatedText className="text-sm font-medium">{value.text}</TruncatedText>
    </span>
  );
}

export interface InspectionsBoardColumnsOptions {
  /** Candidate names per inspection, from the open "Needs a person" cards (G12). */
  candidateNames: ReadonlyMap<string, string[]>;
  inspectionHref: (inspectionUuid: string) => string;
  truckHref: (truckUuid: string) => string;
  trailerHref: (trailerUuid: string) => string;
}

/**
 * The Inspections table (modelled on Analytics › Public Safety Record ›
 * Inspections), one value per column in the app's table look: the report
 * number first (the link), date, time, state, level, driver, how the driver
 * was matched, truck, trailer, violations, OOS, SMS points, result, close-out
 * status, source and DataQs. Statuses are the app's dot + label; sortable ids
 * are mapped in `INSPECTION_SORT_FIELDS`.
 */
export const getInspectionsBoardColumns = ({
  candidateNames,
  inspectionHref,
  truckHref,
  trailerHref,
}: InspectionsBoardColumnsOptions): ColumnDef<InspectionListItem>[] => [
  {
    id: "report",
    header: "Report #",
    enableHiding: false,
    // The inspection is what this table is about, so its number is the link —
    // the Trucks number cell's look.
    cell: ({ row }) =>
      row.original.report_number ? (
        <HoverPrefetchLink
          href={inspectionHref(row.original.uuid)}
          onClick={stop}
          className="block min-w-0 truncate pr-2 text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
        >
          {row.original.report_number}
        </HoverPrefetchLink>
      ) : (
        DASH
      ),
    size: 160,
    minSize: 130,
  },
  {
    id: "date",
    header: "Date",
    cell: ({ row }) => textCell(formatBoardDay(row.original.inspection_date)),
    size: 110,
    minSize: 96,
  },
  {
    id: "time",
    header: "Time",
    cell: ({ row }) => textCell(formatClock(row.original.inspection_time)),
    size: 100,
    minSize: 84,
  },
  {
    id: "state",
    header: "State",
    cell: ({ row }) => textCell(row.original.state),
    size: 100,
    minSize: 90,
  },
  {
    id: "level",
    header: "Level",
    cell: ({ row }) => {
      const level = levelNumber(row.original.inspection_level);
      return textCell(level ? `Level ${level}` : null);
    },
    size: 90,
    minSize: 80,
  },
  {
    id: "driver",
    header: "Driver",
    // The linked driver, or "Needs a person" while the match waits on someone;
    // a not-ours row has no driver of ours (Source says why).
    cell: ({ row }) => {
      const item = row.original;
      if (item.record_source === "not_ours") return DASH;
      const name = item.first_driver?.full_name?.trim();
      if (name) return <DriverPageLink driverUuid={item.first_driver?.uuid} name={name} />;
      const driver = driverCell(item, candidateNames.get(item.uuid));
      return driver.tone === "attention" ? (
        <StatusCell value={{ text: driver.name, tone: "attention" }} />
      ) : (
        DASH
      );
    },
    size: 190,
    minSize: 150,
  },
  {
    id: "driver_match",
    header: "Driver match",
    // How the driver was found ("ELD log"), who it may be ("Carlos or Luis"),
    // or that nobody matched.
    cell: ({ row }) =>
      textCell(driverCell(row.original, candidateNames.get(row.original.uuid)).detail),
    size: 170,
    minSize: 130,
  },
  {
    id: "truck",
    header: "Truck",
    cell: ({ row }) => {
      const truck = row.original.truck;
      if (!truck?.truck_number) return DASH;
      return truck.uuid ? (
        <EntityLink href={truckHref(truck.uuid)}>{truck.truck_number}</EntityLink>
      ) : (
        textCell(truck.truck_number)
      );
    },
    size: 110,
    minSize: 90,
  },
  {
    id: "trailer",
    header: "Trailer",
    cell: ({ row }) => {
      const trailer = row.original.trailer;
      if (!trailer?.trailer_number) return DASH;
      return trailer.uuid ? (
        <EntityLink href={trailerHref(trailer.uuid)}>{trailer.trailer_number}</EntityLink>
      ) : (
        textCell(trailer.trailer_number)
      );
    },
    size: 110,
    minSize: 90,
  },
  {
    id: "violations",
    header: "Violations",
    cell: ({ row }) => numberCell(String(row.original.violation_count ?? 0)),
    size: 124,
    minSize: 116,
  },
  {
    id: "oos",
    header: "OOS",
    cell: ({ row }) => textCell(outOfServiceCell(row.original).text),
    size: 150,
    minSize: 100,
  },
  {
    id: "points",
    header: "Points",
    cell: ({ row }) => numberCell(formatPoints(row.original.points_today)),
    size: 104,
    minSize: 96,
  },
  {
    id: "result",
    header: "Result",
    cell: ({ row }) => <StatusCell value={resultPill(row.original)} />,
    size: 170,
    minSize: 120,
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => <StatusCell value={statusCell(row.original)} />,
    size: 230,
    minSize: 150,
  },
  {
    id: "pay_closeout",
    header: "Pay close-out",
    // Part 3 S1.8: Open / Done, separate from the §36 Status column above.
    cell: ({ row }) => <StatusCell value={payCloseoutCell(row.original)} />,
    size: 130,
    minSize: 110,
  },
  {
    id: "source",
    header: "Source",
    cell: ({ row }) => {
      const source = row.original.record_source;
      if (!isSafetyRecordSource(source)) return DASH;
      const meta = SAFETY_RECORD_SOURCE_META[source];
      return <StatusCell value={{ text: meta.label, tone: meta.tone }} />;
    },
    size: 170,
    minSize: 130,
  },
  {
    id: "dataqs",
    header: "DataQs",
    cell: ({ row }) => <StatusCell value={dataQsCell(row.original)} />,
    size: 170,
    minSize: 120,
  },
];
