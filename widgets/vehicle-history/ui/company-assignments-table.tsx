"use client";

import type { CompanySummary } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import {
  CompanyBadge,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

/** One company period of a vehicle — the shape trucks and trailers share. */
export interface CompanyAssignmentPeriod {
  uuid: string;
  company: CompanySummary;
  started_on: string;
  ended_on?: string | null;
  end_reason?: string | null;
  started_by?: { name?: string | null } | null;
  ended_by?: { name?: string | null } | null;
}

const COLUMN_COUNT = 4;
const EMPTY = "—";

/** "who assigned → who ended", collapsing to one name when the same person did both. */
const byWhom = (period: CompanyAssignmentPeriod): string => {
  const started = period.started_by?.name?.trim();
  const ended = period.ended_by?.name?.trim();
  if (ended && ended !== started) return `${started || EMPTY} → ${ended}`;
  return started || EMPTY;
};

export interface CompanyAssignmentsTableProps {
  periods: CompanyAssignmentPeriod[];
  isLoading?: boolean;
  /** "truck" / "trailer" — the empty state's wording. */
  vehicleNoun: string;
  /** More (older) periods exist — a "Load more" row fetches the next page. */
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
}

/**
 * "Company assignments" of a vehicle's History tab: the companies it belonged
 * to and when (`GET /{trucks|trailers}/{uuid}/assignments`), newest first —
 * an open period reads "Present". Only periods at companies the user can
 * access are listed (D10), so it still renders after the vehicle left the
 * selected companies, when the detail itself is a 404.
 *
 * Titled on purpose: the same tab lists DRIVER episodes below it, and a
 * company period must not read as one of those.
 */
export function CompanyAssignmentsTable({
  periods,
  isLoading = false,
  vehicleNoun,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
}: CompanyAssignmentsTableProps) {
  return (
    <section className="flex min-w-0 flex-col gap-3 bg-surface p-3">
      <h3 className="text-lg/6 font-semibold text-label">Company assignments</h3>
      <GridTable minWidth="min-w-[720px]">
        <TableHeader className="bg-surface-secondary">
          <TableRow className="border-line hover:bg-transparent">
            <TableHead className={cn(gridTableHeadCellClass, "w-[240px]")}>Company</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[240px]")}>Period</TableHead>
            <TableHead className={gridTableHeadCellClass}>Reason</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[220px]")}>By</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            [0, 1].map((index) => (
              <TableRow key={index} className="border-line hover:bg-transparent">
                <TableCell colSpan={COLUMN_COUNT} className="h-10 px-4 py-0">
                  <Skeleton className="h-4 w-full" />
                </TableCell>
              </TableRow>
            ))
          ) : periods.length === 0 ? (
            <TableRow className="border-line hover:bg-transparent">
              <TableCell
                colSpan={COLUMN_COUNT}
                className="h-12 px-4 text-center text-sm text-label-secondary"
              >
                {`This ${vehicleNoun} has no company periods at the companies you can access.`}
              </TableCell>
            </TableRow>
          ) : (
            periods.map((period) => (
              <TableRow key={period.uuid} className="border-line hover:bg-transparent">
                <TableCell className={gridTableBodyCellClass}>
                  <CompanyBadge company={period.company} />
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {`${formatDate(period.started_on)} – `}
                  {period.ended_on ? (
                    formatDate(period.ended_on)
                  ) : (
                    <span className="text-label">Present</span>
                  )}
                </TableCell>
                <TableCell className={cn(gridTableBodyCellClass, "truncate text-label-secondary")}>
                  <span title={period.end_reason ?? undefined}>{period.end_reason || EMPTY}</span>
                </TableCell>
                <TableCell className={cn(gridTableBodyCellClass, "truncate text-label-secondary")}>
                  {byWhom(period)}
                </TableCell>
              </TableRow>
            ))
          )}
          {!isLoading && hasNextPage && onLoadMore ? (
            <TableRow className="border-line hover:bg-transparent">
              <TableCell colSpan={COLUMN_COUNT} className="h-10 px-4 py-1 text-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onLoadMore}
                  disabled={isFetchingNextPage}
                >
                  {isFetchingNextPage ? "Loading…" : "Load older periods"}
                </Button>
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </GridTable>
    </section>
  );
}
