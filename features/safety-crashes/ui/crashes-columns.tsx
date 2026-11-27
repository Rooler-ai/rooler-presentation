"use client";

import {
  SAFETY_TONE_DOT_COLOR,
  companyFaultLabel,
  companyHref,
  formatPoints,
  type SafetyTone,
} from "@/entities/safety";
import type { CrashRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import type { MouseEvent } from "react";

import {
  DriverPageLink,
  HoverPrefetchLink,
  OutlineStatusBadge,
  StatusBadge,
  TruncatedText,
} from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import {
  formatClockTime,
  formatCrashDayShort,
  preventabilityTone,
  severityChips,
} from "../lib/crash-format";

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell (Trailers, Drivers). */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

/**
 * The crash page's "Needs a person" match card — where a crash with no driver
 * of ours linked yet ("Not matched") sends the person who picks one.
 */
export const CRASH_MATCH_ANCHOR = "crash-match";
const crashMatchHref = (crashUuid: string) =>
  companyHref(`/safety/crashes/${crashUuid}#${CRASH_MATCH_ANCHOR}`);

/** The place as printed everywhere (handoff 40): `place`, else the older city / location. */
const placeOf = (crash: Pick<CrashRead, "place" | "location" | "city">) =>
  crash.place?.trim() || crash.location?.trim() || crash.city?.trim() || "";

/** Loading bar widths, cycled by row so the skeleton isn't a block. */
const WIDTHS = ["w-[70%]", "w-[45%]", "w-[85%]", "w-[55%]"] as const;
const widthFor = (rowIndex: number): string => WIDTHS[rowIndex % WIDTHS.length] ?? WIDTHS[0];

/** A grey bar in a line box of the loaded text's height, so loading rows match loaded ones. */
const bar = (line: "h-5" | "h-4", className: string) => (
  <span aria-hidden className={cn("flex w-full items-center", line)}>
    <Skeleton
      className={cn(line === "h-5" ? "h-3.5" : "h-3", "max-w-full rounded-md", className)}
    />
  </span>
);

/** A severity chip's label colour: the outline pill stays white with a neutral border. */
const CHIP_TEXT: Partial<Record<SafetyTone, string>> = {
  danger: "text-accent-red",
  warning: "text-accent-orange",
};

/**
 * column id → the list's sort field; `withServerSortability` keeps only what
 * `query-config.sortable` lists: the day, the state, the driver's name and the
 * severity (fatal → injury → tow-away → the rest; BAC-495), the company.
 */
export const CRASHES_SORT_FIELDS: SortFieldMap = {
  date: "occurred_on",
  where: "state",
  driver: "driver.full_name",
  severity: "severity",
  company: "company.name",
};

/**
 * "All crashes" on the data grid (Figma 6066:92016): Date (the day, the
 * crash page's link, over the time) · Where (the state in a grey circle, the
 * place over the server's `source_line`) · Driver ("Not matched" → the crash
 * page's match card while none is linked) · Severity
 * (outline chips: killed red, injuries orange, tow-away plain) · Points
 * (Crash Indicator points today, `—` when not counted) ·
 * Preventability (the server's text as a status, `null` = "Not reviewed") ·
 * Fault (the incident file's fault decision, blank without one).
 */
export const getCrashesColumns = (today: Date): ColumnDef<CrashRead>[] => [
  {
    id: "date",
    accessorKey: "occurred_on",
    header: "Date",
    size: 120,
    minSize: 100,
    meta: {
      skeleton: () => (
        <span className="flex w-full flex-col gap-0.5">
          {bar("h-5", "w-12")}
          {bar("h-4", "w-14")}
        </span>
      ),
    },
    cell: ({ row }) => {
      const time = formatClockTime(row.original.occurred_time);
      return (
        <span className="flex min-w-0 flex-col gap-0.5 font-medium">
          {/* The crash's day is the row's link (keyboard, a new tab), as the
              Claims number cell; the row's press opens the same page. */}
          <HoverPrefetchLink
            href={companyHref(`/safety/crashes/${row.original.uuid}`)}
            onClick={stop}
            className="w-fit max-w-full truncate text-sm/5 text-label hover:text-primary hover:underline [text-underline-position:from-font]"
          >
            {formatCrashDayShort(row.original.occurred_on, today)}
          </HoverPrefetchLink>
          {time ? <span className="text-xs/4 text-label-tertiary">{time}</span> : null}
        </span>
      );
    },
  },
  {
    id: "where",
    accessorFn: (crash) => placeOf(crash),
    header: "Where",
    size: 360,
    minSize: 220,
    meta: {
      // Takes the width the other columns leave, as the frame's Where does.
      grow: true,
      skeleton: (rowIndex) => (
        <span className="flex w-full min-w-0 items-center gap-1.5">
          <Skeleton aria-hidden className="size-8 shrink-0 rounded-full" />
          <span className="flex w-full min-w-0 flex-col gap-0.5">
            {bar("h-5", cn("max-w-[260px]", widthFor(rowIndex)))}
            {bar("h-4", cn("max-w-[180px]", widthFor(rowIndex + 1)))}
          </span>
        </span>
      ),
    },
    cell: ({ row }) => {
      const { state, source_line: sourceLine } = row.original;
      const place = placeOf(row.original);
      const source = sourceLine?.trim();
      if (!state && !place && !source) return DASH;
      return (
        <span className="flex min-w-0 items-center gap-1.5">
          {state ? (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-line text-sm/[18px] font-semibold text-label">
              {state}
            </span>
          ) : null}
          <span className="flex min-w-0 flex-col gap-0.5">
            {place ? (
              <TruncatedText className="text-sm/5 font-medium">{place}</TruncatedText>
            ) : null}
            {/* Where the crash is known from (FMCSA and your report, Only in
                Rooler · waiting on FMCSA, Out of SMS · in the register…). */}
            {source ? (
              <TruncatedText
                className={cn(
                  "text-xs/4",
                  source.startsWith("Only in Rooler") ? "text-accent-blue" : "text-label-tertiary",
                )}
              >
                {source}
              </TruncatedText>
            ) : null}
          </span>
        </span>
      );
    },
  },
  {
    id: "driver",
    accessorFn: (crash) => crash.driver?.full_name ?? "",
    header: "Driver",
    size: 180,
    minSize: 120,
    meta: { skeleton: (rowIndex) => bar("h-5", widthFor(rowIndex + 1)) },
    cell: ({ row }) => {
      const driver = row.original.driver;
      if (driver?.full_name) {
        return <DriverPageLink driverUuid={driver.uuid} name={driver.full_name} />;
      }
      // Not our truck: nobody of ours to match.
      if (row.original.record_source === "not_ours") return DASH;
      // No driver of ours linked yet (FMCSA's crashes): the crash page's match card picks one.
      return (
        <HoverPrefetchLink
          href={crashMatchHref(row.original.uuid)}
          onClick={stop}
          className="w-fit max-w-full truncate text-sm font-medium text-accent-orange hover:underline [text-underline-position:from-font]"
        >
          Not matched
        </HoverPrefetchLink>
      );
    },
  },
  {
    id: "severity",
    header: "Severity",
    size: 180,
    minSize: 140,
    meta: {
      // The outline chips' 24px pills.
      skeleton: (rowIndex) => (
        <span aria-hidden className="flex items-center gap-1.5">
          <Skeleton className="h-6 w-16 rounded-lg" />
          {rowIndex % 2 === 0 ? <Skeleton className="h-6 w-14 rounded-lg" /> : null}
        </span>
      ),
    },
    cell: ({ row }) => {
      const chips = severityChips(row.original);
      if (chips.length === 0) return DASH;
      return (
        <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
          {chips.map((chip) => (
            <OutlineStatusBadge
              key={chip.label}
              label={chip.label}
              className={cn("px-2", CHIP_TEXT[chip.tone] ?? "text-label")}
            />
          ))}
        </span>
      );
    },
  },
  {
    id: "points",
    accessorFn: (crash) => crash.points ?? -1,
    header: () => (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0}>Points</span>
        </TooltipTrigger>
        <TooltipContent>Crash Indicator points today, Rooler estimate</TooltipContent>
      </Tooltip>
    ),
    size: 90,
    minSize: 70,
    enableSorting: false,
    meta: { skeleton: () => bar("h-5", "w-6") },
    cell: ({ row }) => {
      const points = row.original.points;
      // `null` when it isn't on FMCSA, is out of SMS or is history ("—").
      return (
        <span
          className={cn(
            "font-mono text-sm tabular-nums",
            points !== null && points !== undefined && points > 0
              ? "text-accent-orange"
              : "text-label-secondary",
          )}
        >
          {formatPoints(points)}
        </span>
      );
    },
  },
  {
    id: "preventability",
    accessorKey: "preventability",
    header: "Preventability",
    size: 180,
    minSize: 140,
    enableSorting: false,
    meta: {
      // The status dot beside its label.
      skeleton: (rowIndex) => (
        <span aria-hidden className="flex w-full items-center gap-2">
          <Skeleton className="size-2 shrink-0 rounded-full" />
          {bar("h-5", widthFor(rowIndex + 2))}
        </span>
      ),
    },
    cell: ({ row }) => {
      const text = row.original.preventability ?? "Not reviewed";
      return (
        <StatusBadge
          label={text}
          color={SAFETY_TONE_DOT_COLOR[preventabilityTone(row.original.preventability)]}
          className="max-w-full overflow-hidden whitespace-nowrap"
        />
      );
    },
  },
  {
    // The company's own fault decision (handoff 11 §1) — not the preventability beside it.
    id: "fault",
    accessorFn: (crash) => companyFaultLabel(crash.company_fault) ?? "",
    header: "Fault",
    size: 140,
    minSize: 110,
    enableSorting: false,
    meta: { skeleton: (rowIndex) => bar("h-5", widthFor(rowIndex + 3)) },
    cell: ({ row }) => {
      const label = companyFaultLabel(row.original.company_fault);
      return label ? <span className="truncate text-sm font-medium">{label}</span> : DASH;
    },
  },
];
