"use client";

import type { MouseEvent } from "react";

import { SAFETY_TONE_DOT_COLOR, companyHref } from "@/entities/safety";
import type { RegisterRow } from "@/shared/api/generated/models";
import { HoverPrefetchLink, TableStatusDot, TruncatedText } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { formatCrashDay, registerPlace } from "../lib/crash-format";
import { CRASH_MATCH_ANCHOR } from "./crashes-columns";

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell (Trailers, Drivers). */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

/**
 * A warning value: the app's status dot in the warning colour beside the text.
 * `focusable` when a tooltip explains it, so the keyboard reaches it too.
 */
const warnCell = (label: string, focusable = false) => (
  <span
    tabIndex={focusable ? 0 : undefined}
    className="flex min-w-0 items-center gap-2 text-sm font-medium"
  >
    <TableStatusDot color={SAFETY_TONE_DOT_COLOR.warning} className="shrink-0" />
    <TruncatedText>{label}</TruncatedText>
  </span>
);

/**
 * "Reports on file" (handoff 43): one line per document ("State crash report ·
 * tn-report.pdf · uploaded by Sage Ali"). Only a PDF in the police report
 * folder counts as the state crash report, so the row can list an image and
 * still say "State crash report missing" — warned, the lines in its tooltip.
 */
const reportsOf = (row: RegisterRow): { text: string; lines: string[]; warn: boolean } => {
  const lines = (row.reports_on_file ?? []).filter((line) => line.trim());
  if (row.state_report_missing) return { text: "State crash report missing", lines, warn: true };
  return { text: lines.length > 0 ? lines.join(", ") : "—", lines, warn: false };
};

const numberCell = (value: number | undefined) => (
  <span className="text-sm tabular-nums">{value ?? 0}</span>
);

/**
 * The 390.15(b) accident register on the data grid, one value per column:
 * Date · Keep until (warned once the crash is out of the SMS window but must
 * still be kept) · Nearest city, state (the server's `nearest_place`) · Driver
 * ("Not matched yet" → the crash's match card) · Injuries · Fatalities ·
 * Hazmat released · Reports on file (a line per document; "State crash report
 * missing" warned until a PDF is in the police report folder).
 * Every row is on one page, so headers sort in the browser.
 */
export const getAccidentRegisterColumns = (): ColumnDef<RegisterRow>[] => [
  {
    id: "date",
    accessorKey: "crash_date",
    header: "Date",
    size: 120,
    minSize: 110,
    // The crash's day is the row's link (keyboard, a new tab), as on All crashes.
    cell: ({ row }) => (
      <HoverPrefetchLink
        href={companyHref(`/safety/crashes/${row.original.crash_uuid}`)}
        onClick={stop}
        className="block min-w-0 truncate text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
      >
        {formatCrashDay(row.original.crash_date)}
      </HoverPrefetchLink>
    ),
  },
  {
    id: "keep_until",
    accessorKey: "keep_until",
    header: "Keep until",
    size: 130,
    minSize: 120,
    cell: ({ row }) => {
      const { keep_until: keepUntil, keep_until_warn: warn } = row.original;
      if (!keepUntil) return DASH;
      const day = formatCrashDay(keepUntil);
      if (!warn) return <span className="truncate text-sm">{day}</span>;
      return (
        <Tooltip>
          <TooltipTrigger asChild>{warnCell(day, true)}</TooltipTrigger>
          <TooltipContent>
            No longer in the SMS window — keep the record until this day
          </TooltipContent>
        </Tooltip>
      );
    },
  },
  {
    id: "place",
    accessorFn: (row) => registerPlace(row),
    header: "Nearest city, state",
    size: 200,
    minSize: 160,
    // Takes the width the other columns leave.
    meta: { grow: true },
    cell: ({ row }) => {
      const place = registerPlace(row.original);
      return place === "—" ? DASH : <TruncatedText className="text-sm">{place}</TruncatedText>;
    },
  },
  {
    id: "driver",
    accessorFn: (row) => row.driver ?? "",
    header: "Driver",
    size: 160,
    minSize: 120,
    cell: ({ row }) => {
      const { driver, driver_matched: matched, crash_uuid: crashUuid } = row.original;
      // No driver linked yet: the server writes "Not matched yet"; it opens the crash's match card.
      if (matched === false || !driver) {
        return (
          <HoverPrefetchLink
            href={companyHref(`/safety/crashes/${crashUuid}#${CRASH_MATCH_ANCHOR}`)}
            onClick={stop}
            className="block min-w-0 truncate text-sm font-medium text-accent-orange hover:underline [text-underline-position:from-font]"
          >
            {driver?.trim() || "Not matched yet"}
          </HoverPrefetchLink>
        );
      }
      return <TruncatedText className="text-sm">{driver}</TruncatedText>;
    },
  },
  {
    id: "injuries",
    accessorKey: "injuries",
    header: "Injuries",
    size: 110,
    minSize: 90,
    cell: ({ row }) => numberCell(row.original.injuries),
  },
  {
    id: "fatalities",
    accessorKey: "fatalities",
    header: "Fatalities",
    size: 120,
    minSize: 90,
    cell: ({ row }) => numberCell(row.original.fatalities),
  },
  {
    id: "hazmat",
    accessorFn: (row) => (row.hazmat_released ? 1 : 0),
    header: "Hazmat released",
    size: 170,
    minSize: 120,
    cell: ({ row }) => (
      <span className="text-sm">{row.original.hazmat_released ? "Yes" : "No"}</span>
    ),
  },
  {
    id: "reports",
    accessorFn: (row) => reportsOf(row).text,
    header: "Reports on file",
    size: 260,
    minSize: 150,
    cell: ({ row }) => {
      const reports = reportsOf(row.original);
      if (reports.text === "—") return DASH;
      const cell = reports.warn ? (
        warnCell(reports.text, reports.lines.length > 0)
      ) : (
        <span tabIndex={0} className="block min-w-0 truncate text-sm">
          {reports.text}
        </span>
      );
      if (reports.lines.length === 0) return cell;
      return (
        <Tooltip>
          <TooltipTrigger asChild>{cell}</TooltipTrigger>
          <TooltipContent className="flex max-w-96 flex-col gap-1">
            {reports.lines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </TooltipContent>
        </Tooltip>
      );
    },
  },
];
