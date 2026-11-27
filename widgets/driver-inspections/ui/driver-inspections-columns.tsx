"use client";

import { cn } from "@/shared/lib/cn";
import type { DriverInspectionRow } from "@/shared/api/generated/models";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { IconChevronDown } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui";

import {
  formatCalendarDate,
  formatPoints,
  inspectionPlaceLabel,
  linkedByLabel,
  seatLabel,
  violationsLabel,
} from "../model/driver-inspections-format";

const textCell = (value: string) => <span className="truncate text-sm">{value}</span>;

export type DriverInspectionsColumnsOptions = {
  /** `/{scopeKey}/safety/inspection/{uuid}`. */
  reportHref: (row: DriverInspectionRow) => string;
  openUuid: string | null;
  onToggle: (row: DriverInspectionRow) => void;
};

/**
 * The driver tab's inspection columns. Ids match
 * `DRIVER_INSPECTIONS_SORT_FIELDS` for the ones the server can sort on.
 */
export const getDriverInspectionsColumns = ({
  reportHref,
  openUuid,
  onToggle,
}: DriverInspectionsColumnsOptions): ColumnDef<DriverInspectionRow>[] => [
  {
    id: "expand",
    header: "",
    enableSorting: false,
    enableHiding: false,
    size: 44,
    minSize: 44,
    cell: ({ row }) => {
      const open = row.original.uuid === openUuid;
      return (
        <button
          type="button"
          aria-label={open ? "Hide violations" : "Show violations"}
          aria-expanded={open}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(row.original);
          }}
          className="flex size-6 items-center justify-center rounded-md text-label-secondary hover:bg-surface-secondary"
        >
          <IconChevronDown
            className={cn("size-4 transition-transform", open ? "rotate-180" : "-rotate-90")}
            aria-hidden
          />
        </button>
      );
    },
  },
  {
    id: "date",
    header: "Date",
    accessorFn: (row) => row.inspection_date ?? "",
    cell: ({ row }) => textCell(formatCalendarDate(row.original.inspection_date)),
    size: 130,
    minSize: 110,
  },
  {
    id: "report",
    header: "Report number",
    accessorFn: (row) => row.report_number ?? "",
    enableHiding: false,
    cell: ({ row }) => (
      <ScopedLink
        href={reportHref(row.original)}
        onClick={(event) => event.stopPropagation()}
        className="block min-w-0 truncate text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
      >
        {row.original.report_number || "Open"}
      </ScopedLink>
    ),
    size: 160,
    minSize: 130,
  },
  {
    id: "level",
    header: "Level",
    accessorFn: (row) => row.inspection_level ?? "",
    cell: ({ row }) => textCell(row.original.level_text ?? "—"),
    size: 190,
    minSize: 120,
  },
  {
    id: "place",
    header: "Location",
    enableSorting: false,
    accessorFn: (row) => inspectionPlaceLabel(row),
    cell: ({ row }) => textCell(inspectionPlaceLabel(row.original)),
    size: 220,
    minSize: 140,
  },
  {
    id: "seat",
    header: "Seat",
    enableSorting: false,
    accessorFn: (row) => row.slot,
    cell: ({ row }) => textCell(seatLabel(row.original.slot)),
    size: 110,
    minSize: 90,
  },
  {
    id: "linked",
    header: "How linked",
    enableSorting: false,
    accessorFn: (row) => linkedByLabel(row.linked_by),
    cell: ({ row }) => (
      <span className="truncate text-sm" title={row.original.link_reason ?? undefined}>
        {linkedByLabel(row.original.linked_by)}
      </span>
    ),
    size: 230,
    minSize: 150,
  },
  {
    id: "violations",
    header: "Violations",
    enableSorting: false,
    accessorFn: (row) => row.violation_count ?? 0,
    cell: ({ row }) => {
      const label = violationsLabel(row.original);
      return (
        <span
          className={cn(
            "truncate text-sm",
            label === "Clean" ? "text-label-secondary" : "text-label",
            label.includes("OOS") && "font-medium text-accent-red",
          )}
        >
          {label}
        </span>
      );
    },
    size: 170,
    minSize: 120,
  },
  {
    id: "points",
    header: "Points",
    enableSorting: false,
    accessorFn: (row) => row.points ?? 0,
    cell: ({ row }) => (
      <span className="text-sm font-medium tabular-nums">{formatPoints(row.original.points)}</span>
    ),
    size: 90,
    minSize: 80,
  },
];
