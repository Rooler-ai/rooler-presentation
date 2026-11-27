"use client";

import type { MouseEvent } from "react";

import { SAFETY_TONE_CLASSES } from "@/entities/safety";
import type { DisputeCard } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { HoverPrefetchLink, OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import {
  decidedViaLabel,
  disputeBoardRecordLine,
  disputeDecidedBy,
  disputeHref,
  disputeNextLines,
  disputePointsText,
  disputeStatusTone,
  trackLabel,
} from "../../lib/dispute-display";

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell (Trailers, Drivers). */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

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

/** Two lines of text (14px over 12px), as the frame's Code and Description cells. */
const twoLineSkeleton = (rowIndex: number) => (
  <span className="flex w-full flex-col gap-0.5">
    {bar("h-5", widthFor(rowIndex))}
    {bar("h-4", widthFor(rowIndex + 1))}
  </span>
);

/** The outline chip's 24px pill. */
const chipSkeleton = (width: string) => (
  <Skeleton aria-hidden className={cn("h-6 rounded-lg", width)} />
);

/**
 * column id → the list's sort field; `withServerSortability` keeps only what
 * `query-config.sortable` lists (number, kind, status and the dates).
 */
export const DISPUTES_SORT_FIELDS: SortFieldMap = {
  code: "number",
  status: "status",
  next: "next_action_date",
};

/**
 * The board's grid (Figma 6255:101558): Code (the number, the dispute page's
 * link, over the owner) · Description (the title over the contested record —
 * its line, place and driver) · Type (a chip per track) · Status (the
 * server's words, toned) · Decided by (who, over the route) · Points (over
 * the BASIC) · Next (the step over its day, sorted on the server). A cell the
 * dispute has nothing for shows the dash.
 */
export const getDisputesColumns = (): ColumnDef<DisputeCard>[] => [
  {
    id: "code",
    accessorKey: "number",
    header: "Code",
    size: 200,
    minSize: 150,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) => {
      const { uuid, number, owner } = row.original;
      return (
        <span className="flex min-w-0 flex-col gap-0.5 font-medium">
          {/* The number is the row's link (keyboard, a new tab), as on Crashes;
              the row's press opens the same page. */}
          <HoverPrefetchLink
            href={disputeHref(uuid)}
            onClick={stop}
            className="w-fit max-w-full truncate text-sm/5 text-label hover:text-primary hover:underline [text-underline-position:from-font]"
          >
            {number}
          </HoverPrefetchLink>
          {owner?.full_name ? (
            <TruncatedText className="text-xs/4 text-label-secondary">
              {owner.full_name}
            </TruncatedText>
          ) : null}
        </span>
      );
    },
  },
  {
    id: "description",
    accessorKey: "title",
    header: "Description",
    size: 400,
    minSize: 240,
    enableSorting: false,
    meta: {
      // Takes the width the other columns leave, as the frame's Description does.
      grow: true,
      skeleton: twoLineSkeleton,
    },
    cell: ({ row }) => (
      <span className="flex min-w-0 flex-col gap-0.5 font-medium">
        <TruncatedText className="text-sm/5 text-label">{row.original.title}</TruncatedText>
        <TruncatedText className="text-xs/4 text-label-secondary">
          {disputeBoardRecordLine(row.original.record)}
        </TruncatedText>
      </span>
    ),
  },
  {
    id: "type",
    accessorFn: (dispute) => dispute.tracks.join(","),
    header: "Type",
    size: 170,
    minSize: 120,
    enableSorting: false,
    meta: { skeleton: () => chipSkeleton("w-16") },
    cell: ({ row }) => {
      const { tracks } = row.original;
      if (tracks.length === 0) return DASH;
      return (
        <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
          {tracks.map((track) => (
            <OutlineStatusBadge
              key={track}
              label={trackLabel(track)}
              className="px-2 text-label-secondary"
            />
          ))}
        </span>
      );
    },
  },
  {
    id: "status",
    accessorKey: "status_label",
    header: "Status",
    size: 170,
    minSize: 130,
    meta: { skeleton: () => chipSkeleton("w-28") },
    cell: ({ row }) => (
      // The server's words can be long ("Reconsideration · waiting on Texas
      // DPS"): they clamp with "…" and the tooltip shows them whole.
      <OutlineStatusBadge
        label={<TruncatedText>{row.original.status_label}</TruncatedText>}
        className={cn("max-w-full px-2", SAFETY_TONE_CLASSES[disputeStatusTone(row.original)].text)}
      />
    ),
  },
  {
    id: "decided",
    accessorFn: (dispute) => dispute.decided_by ?? "",
    header: "Decided by",
    size: 200,
    minSize: 140,
    enableSorting: false,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) => {
      const who = disputeDecidedBy(row.original);
      const via = decidedViaLabel(row.original.decided_via);
      if (!who && !via) return DASH;
      return (
        <span className="flex min-w-0 flex-col gap-0.5 font-medium">
          <TruncatedText className="text-sm/5 text-label">{who ?? via}</TruncatedText>
          {who && via ? (
            <TruncatedText className="text-xs/4 text-label-secondary">{via}</TruncatedText>
          ) : null}
        </span>
      );
    },
  },
  {
    id: "points",
    accessorFn: (dispute) => dispute.points_at_stake ?? 0,
    header: "Points",
    size: 170,
    minSize: 110,
    enableSorting: false,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) => {
      const points = disputePointsText(row.original);
      const basic = row.original.basic_name?.trim();
      if (!points) return DASH;
      return (
        <span className="flex min-w-0 flex-col gap-0.5 font-medium">
          <span className="text-sm/5 text-label">{points.text}</span>
          {basic ? (
            <TruncatedText className="text-xs/4 text-label-secondary">{basic}</TruncatedText>
          ) : null}
        </span>
      );
    },
  },
  {
    id: "next",
    accessorFn: (dispute) => dispute.next_action?.date ?? "",
    header: "Next",
    size: 200,
    minSize: 140,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) => {
      const next = disputeNextLines(row.original.next_action);
      if (!next) return DASH;
      return (
        <span className="flex min-w-0 flex-col gap-0.5 font-medium">
          <TruncatedText className="text-sm/5 text-label">{next.main}</TruncatedText>
          {next.sub ? <span className="text-xs/4 text-label-secondary">{next.sub}</span> : null}
        </span>
      );
    },
  },
];
