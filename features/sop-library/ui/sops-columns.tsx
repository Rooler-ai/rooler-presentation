"use client";

import type { MouseEvent } from "react";

import {
  SopStatusBadge,
  sopCategoryLabel,
  sopHref,
  sopVersionLabel,
  type Sop,
} from "@/entities/sop";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import { HoverPrefetchLink, TruncatedText } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import { isSopReviewDue } from "../lib/review-due";

const stop = (event: MouseEvent) => event.stopPropagation();

const DASH = <span className="text-sm text-label-tertiary">—</span>;

/**
 * column id → the list's sort field; `withServerSortability` keeps only what
 * `query-config.sortable` lists.
 */
export const SOPS_SORT_FIELDS: SortFieldMap = {
  title: "title",
  department: "owner_department.name",
  category: "category",
  status: "status",
  next_review: "next_review_on",
};

/**
 * The library grid: Title (the SOP page's link) · Department · Category ·
 * Status · Current version (with "next: v{n}" when one is scheduled) · Next
 * review (red once due).
 */
export const getSopsColumns = (today: Date): ColumnDef<Sop>[] => [
  {
    id: "title",
    accessorKey: "title",
    header: "Title",
    size: 320,
    minSize: 200,
    meta: { grow: true },
    cell: ({ row }) => (
      <HoverPrefetchLink
        href={sopHref(row.original.uuid)}
        onClick={stop}
        className="block max-w-full truncate text-sm font-medium text-label hover:text-primary hover:underline"
      >
        {row.original.title}
      </HoverPrefetchLink>
    ),
  },
  {
    id: "department",
    accessorFn: (sop) => sop.department.name,
    header: "Department",
    size: 180,
    minSize: 120,
    cell: ({ row }) => (
      <TruncatedText className="text-sm font-medium">{row.original.department.name}</TruncatedText>
    ),
  },
  {
    id: "category",
    accessorFn: (sop) => sopCategoryLabel(sop.category),
    header: "Category",
    size: 150,
    minSize: 110,
    cell: ({ getValue }) => <span className="truncate text-sm">{String(getValue() ?? "")}</span>,
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    size: 130,
    minSize: 110,
    cell: ({ row }) => <SopStatusBadge status={row.original.status} />,
  },
  {
    id: "version",
    accessorFn: (sop) => sop.current_version?.number ?? null,
    header: "Current version",
    size: 150,
    minSize: 120,
    enableSorting: false,
    cell: ({ row }) => {
      const { current_version: current, upcoming_version: upcoming } = row.original;
      if (!current && !upcoming) return DASH;
      return (
        <span className="flex min-w-0 items-baseline gap-1.5 text-sm">
          {current ? <span className="font-medium">{sopVersionLabel(current)}</span> : null}
          {upcoming ? (
            <span className="truncate text-xs text-label-secondary">
              {current ? "next" : "takes effect"} {formatDate(upcoming.effective_from)}
            </span>
          ) : null}
        </span>
      );
    },
  },
  {
    id: "next_review",
    accessorKey: "next_review_on",
    header: "Next review",
    size: 140,
    minSize: 110,
    cell: ({ row }) => {
      const next = row.original.next_review_on;
      if (!next || row.original.status === "retired") return DASH;
      return (
        <span
          className={cn(
            "text-sm",
            isSopReviewDue(next, today) ? "font-medium text-accent-red" : "text-label",
          )}
        >
          {formatDate(next)}
        </span>
      );
    },
  },
];
