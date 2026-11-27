"use client";

import type { MouseEvent } from "react";

import { SAFETY_TONE_CLASSES } from "@/entities/safety";
import type { CitationRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatMoney } from "@/shared/lib/format";
import { HoverPrefetchLink, OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import {
  citationTitle,
  handlingText,
  outcomeLabel,
  outcomeTone,
  reviewReasonLabel,
  seriousnessLabel,
  seriousnessTone,
  ticketHref,
  whereText,
} from "../lib/citation-display";
import { formatCourtAt } from "../lib/court-time";

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell. */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

const WIDTHS = ["w-[70%]", "w-[45%]", "w-[85%]", "w-[55%]"] as const;
const widthFor = (rowIndex: number): string => WIDTHS[rowIndex % WIDTHS.length] ?? WIDTHS[0];

const bar = (line: "h-5" | "h-4", className: string) => (
  <span aria-hidden className={cn("flex w-full items-center", line)}>
    <Skeleton
      className={cn(line === "h-5" ? "h-3.5" : "h-3", "max-w-full rounded-md", className)}
    />
  </span>
);

const twoLineSkeleton = (rowIndex: number) => (
  <span className="flex w-full flex-col gap-0.5">
    {bar("h-5", widthFor(rowIndex))}
    {bar("h-4", widthFor(rowIndex + 1))}
  </span>
);

const chipSkeleton = (width: string) => (
  <Skeleton aria-hidden className={cn("h-6 rounded-lg", width)} />
);

/**
 * column id → the list's sort field; `withServerSortability` keeps only what
 * `query-config.sortable` lists.
 */
export const TICKETS_SORT_FIELDS: SortFieldMap = {
  ticket: "citation_number",
  issued: "issued_on",
  court: "court_at",
  plead_by: "response_due_on",
  amount: "amount",
  handling: "handling",
  outcome: "outcome",
};

/** Two lines: a 14px value over a 12px secondary line. */
function TwoLines({ top, sub }: { top: string; sub?: string | null }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5 font-medium">
      <TruncatedText className="text-sm/5 text-label">{top}</TruncatedText>
      {sub ? <TruncatedText className="text-xs/4 text-label-secondary">{sub}</TruncatedText> : null}
    </span>
  );
}

/**
 * The tickets grid: Ticket (number, the page's link, over the charge) ·
 * Driver (over the truck) · Issued (over where) · Court · Plead by ·
 * Fine · Handling · Seriousness · Result. Every value is the server's;
 * the chips only colour its words.
 */
export const getTicketsColumns = (): ColumnDef<CitationRead>[] => [
  {
    id: "ticket",
    accessorKey: "citation_number",
    header: "Ticket",
    size: 220,
    minSize: 160,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) => {
      const citation = row.original;
      return (
        <span className="flex min-w-0 flex-col gap-0.5 font-medium">
          <HoverPrefetchLink
            href={ticketHref(citation.uuid)}
            onClick={stop}
            className="w-fit max-w-full truncate text-sm/5 text-label hover:text-primary hover:underline [text-underline-position:from-font]"
          >
            {citationTitle(citation)}
          </HoverPrefetchLink>
          {citation.citation_number && citation.offense_text ? (
            <TruncatedText className="text-xs/4 text-label-secondary">
              {citation.offense_text}
            </TruncatedText>
          ) : null}
        </span>
      );
    },
  },
  {
    id: "driver",
    accessorFn: (citation) => citation.driver?.name ?? "",
    header: "Driver",
    size: 200,
    minSize: 140,
    enableSorting: false,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) => {
      const { driver, truck } = row.original;
      if (!driver?.name && !truck?.name) return DASH;
      return (
        <TwoLines top={driver?.name ?? "—"} sub={truck?.name ? `Truck ${truck.name}` : null} />
      );
    },
  },
  {
    id: "issued",
    accessorKey: "issued_on",
    header: "Issued",
    size: 180,
    minSize: 130,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) => (
      <TwoLines top={formatDate(row.original.issued_on)} sub={whereText(row.original) || null} />
    ),
  },
  {
    id: "court",
    accessorKey: "court_at",
    header: "Court",
    size: 210,
    minSize: 140,
    meta: { skeleton: twoLineSkeleton },
    cell: ({ row }) =>
      row.original.court_at ? (
        <TwoLines
          top={formatCourtAt(row.original.court_at, row.original.court_timezone)}
          sub={row.original.court_name}
        />
      ) : (
        DASH
      ),
  },
  {
    id: "plead_by",
    accessorKey: "response_due_on",
    header: "Plead by",
    size: 130,
    minSize: 110,
    meta: { skeleton: (rowIndex) => bar("h-5", widthFor(rowIndex)) },
    cell: ({ row }) =>
      row.original.response_due_on ? (
        <span className="text-sm/5 font-medium text-label">
          {formatDate(row.original.response_due_on)}
        </span>
      ) : (
        DASH
      ),
  },
  {
    id: "amount",
    accessorKey: "amount",
    header: "Fine",
    size: 110,
    minSize: 90,
    meta: { skeleton: (rowIndex) => bar("h-5", widthFor(rowIndex + 2)) },
    cell: ({ row }) =>
      row.original.amount ? (
        <span className="text-sm/5 font-medium text-label tabular-nums">
          {formatMoney(row.original.amount)}
        </span>
      ) : (
        DASH
      ),
  },
  {
    id: "handling",
    accessorKey: "handling",
    header: "Handling",
    size: 170,
    minSize: 120,
    meta: { skeleton: (rowIndex) => bar("h-5", widthFor(rowIndex + 1)) },
    cell: ({ row }) => (
      <TruncatedText className="text-sm/5 font-medium text-label">
        {handlingText(row.original)}
      </TruncatedText>
    ),
  },
  {
    id: "seriousness",
    accessorKey: "seriousness",
    header: "Seriousness",
    size: 160,
    minSize: 120,
    enableSorting: false,
    meta: { skeleton: () => chipSkeleton("w-24") },
    cell: ({ row }) => (
      <OutlineStatusBadge
        label={<TruncatedText>{seriousnessLabel(row.original.seriousness)}</TruncatedText>}
        className={cn(
          "max-w-full px-2",
          SAFETY_TONE_CLASSES[seriousnessTone(row.original.seriousness)].text,
        )}
      />
    ),
  },
  {
    id: "outcome",
    accessorKey: "outcome",
    header: "Result",
    size: 170,
    minSize: 120,
    meta: { skeleton: () => chipSkeleton("w-20") },
    cell: ({ row }) => {
      const citation = row.original;
      return (
        <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
          <OutlineStatusBadge
            label={outcomeLabel(citation.outcome)}
            className={cn("px-2", SAFETY_TONE_CLASSES[outcomeTone(citation.outcome)].text)}
          />
          {/* The server's review_reasons (a possible duplicate, an unclear
              charge, a license action not known, a deferral to confirm on the
              MVR, the court's time zone): a person still has to check it. */}
          {citation.review_reasons && citation.review_reasons.length > 0 ? (
            <span title={citation.review_reasons.map(reviewReasonLabel).join(", ")}>
              <OutlineStatusBadge
                label="Needs review"
                className={cn("px-2", SAFETY_TONE_CLASSES.attention.text)}
              />
            </span>
          ) : null}
        </span>
      );
    },
  },
];
