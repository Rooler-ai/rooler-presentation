"use client";

import type { MouseEvent } from "react";

import { companyHref, formatLongDate } from "@/entities/safety";
import type { IncidentFileListRow } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { HoverPrefetchLink, OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import { fileKindLabel } from "../../lib/incident-file-display";
import { openMattersText } from "../../lib/incident-files-list";

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell (Crashes, Trailers, Drivers). */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

/** Loading bar widths, cycled by row so the skeleton isn't a block. */
const WIDTHS = ["w-[70%]", "w-[45%]", "w-[85%]", "w-[55%]"] as const;
const widthFor = (rowIndex: number): string => WIDTHS[rowIndex % WIDTHS.length] ?? WIDTHS[0];

/** A grey bar in a line box of the loaded text's height, so loading rows match loaded ones. */
const bar = (className: string) => (
  <span aria-hidden className="flex h-5 w-full items-center">
    <Skeleton className={cn("h-3.5 max-w-full rounded-md", className)} />
  </span>
);

/** The file page: `/safety/incident-files/{uuid}`, through the scoped link / router. */
export const incidentFileHref = (fileUuid: string): string =>
  companyHref(`/safety/incident-files/${fileUuid}`);

/**
 * column id → the list's sort field; `withServerSortability` keeps only what
 * `query-config.sortable` lists.
 */
export const INCIDENT_FILES_SORT_FIELDS: SortFieldMap = {
  file_number: "file_number",
  kind: "kind",
  title: "title",
  opened: "occurred_at",
  company: "company.name",
};

/**
 * Safety › Incident files: File # (the file page's link) · Kind · Title ·
 * Open matters ("2 of 3") · Hold (a badge while the legal hold is on) · Owner
 * · Opened (the incident date).
 */
export const getIncidentFilesColumns = (): ColumnDef<IncidentFileListRow>[] => [
  {
    id: "file_number",
    accessorFn: (row) => row.file_number ?? "",
    header: "File #",
    size: 130,
    minSize: 110,
    meta: { skeleton: () => bar("w-20") },
    cell: ({ row }) => (
      // The row's link (keyboard, a new tab), as the Claims number cell; the row's press opens the same page.
      <HoverPrefetchLink
        href={incidentFileHref(row.original.uuid)}
        onClick={stop}
        className="w-fit max-w-full truncate text-sm/5 font-medium text-label hover:text-primary hover:underline [text-underline-position:from-font]"
      >
        {row.original.file_number || "—"}
      </HoverPrefetchLink>
    ),
  },
  {
    id: "kind",
    accessorKey: "kind",
    header: "Kind",
    size: 130,
    minSize: 110,
    meta: { skeleton: (rowIndex) => bar(widthFor(rowIndex + 1)) },
    cell: ({ row }) => (
      <span className="truncate text-sm font-medium">{fileKindLabel(row.original.kind)}</span>
    ),
  },
  {
    id: "title",
    accessorKey: "title",
    header: "Title",
    size: 320,
    minSize: 200,
    meta: {
      grow: true,
      skeleton: (rowIndex) => bar(cn("max-w-[260px]", widthFor(rowIndex))),
    },
    cell: ({ row }) =>
      row.original.title ? (
        <TruncatedText className="text-sm font-medium">{row.original.title}</TruncatedText>
      ) : (
        DASH
      ),
  },
  {
    id: "open_matters",
    accessorFn: (row) => row.open_matters_count ?? 0,
    header: "Open matters",
    size: 130,
    minSize: 110,
    enableSorting: false,
    meta: { skeleton: () => bar("w-10") },
    cell: ({ row }) => (
      <span className="text-sm font-medium tabular-nums">{openMattersText(row.original)}</span>
    ),
  },
  {
    id: "hold",
    accessorKey: "hold_on",
    header: "Hold",
    size: 110,
    minSize: 90,
    enableSorting: false,
    meta: {
      skeleton: (rowIndex) =>
        rowIndex % 3 === 0 ? (
          <Skeleton aria-hidden className="h-6 w-16 rounded-lg" />
        ) : (
          <span aria-hidden />
        ),
    },
    cell: ({ row }) =>
      row.original.hold_on ? <OutlineStatusBadge label="Hold on" className="text-label" /> : null,
  },
  {
    id: "owner",
    accessorFn: (row) => row.owner?.label ?? "",
    header: "Owner",
    size: 180,
    minSize: 120,
    enableSorting: false,
    meta: { skeleton: (rowIndex) => bar(widthFor(rowIndex + 2)) },
    cell: ({ row }) =>
      row.original.owner?.label ? (
        <TruncatedText className="text-sm font-medium">{row.original.owner.label}</TruncatedText>
      ) : (
        DASH
      ),
  },
  {
    id: "opened",
    accessorKey: "occurred_at",
    header: "Opened",
    size: 130,
    minSize: 110,
    meta: { skeleton: () => bar("w-20") },
    cell: ({ row }) => {
      const day = formatLongDate(row.original.occurred_at);
      return day ? <span className="truncate text-sm font-medium">{day}</span> : DASH;
    },
  },
];
