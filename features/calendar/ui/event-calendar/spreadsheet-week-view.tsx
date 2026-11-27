"use client";

import React, { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import { format, isToday } from "date-fns";
import { RiArrowDownSLine } from "@remixicon/react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/kibo-ui/spinner";
import { cn } from "@/shared/lib/cn";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { NO_TARGETS_HINT, useWeekTargets } from "../../model/week-targets";

import "./spreadsheet-week-view.css";
import { COL, fmtMoney, signedMoney } from "./spreadsheet-week-view.shared";
import { useStretchedDayWidth } from "../../lib/use-stretched-day-width";
import { useContentColumnWidths } from "../../lib/use-content-column-widths";
import {
  computeDispatcherTotals,
  driverMetrics,
  driverRowKey,
  getWeekDays,
  groupDriversByDispatcher,
  groupEventsByDriver,
} from "../../lib/week-view-math";
import type { CalendarEvent, Driver } from "../../model/types";

// The driver-row body uses `@jspreadsheet-ce/react`. Lazy-load it (like
// DataGridSpreadsheet) so the jspreadsheet bundle + CSS stay out of the main /
// server chunk until the Alternative Calendar is actually rendered.
const SpreadsheetGroupBody = lazy(() => import("./spreadsheet-group-body"));

// Same props as WeekView so the two views are interchangeable.
interface SpreadsheetWeekViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  drivers: Driver[];
  isLoading?: boolean;
  onEventSelect: (event: CalendarEvent, position: { x: number; y: number }) => void;
  onEventCreate: (startTime: Date, driverId?: string, position?: { x: number; y: number }) => void;
  onDraftCreate?: (startTime: Date, driverId: string, rate: number, miles: number) => void;
  onEventTypeCreate?: (startTime: Date, driverId: string, eventType: string) => void;
  driverDispatcherMap?: Record<string, string>;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  onOpenLoad?: (loadId: string) => void;
  onOpenDriver?: (driverId: string) => void;
  onOpenTruck?: (truckId: string) => void;
  onOpenTrailer?: (trailerId: string) => void;
  isSearchMode?: boolean;
  /**
   * Report mode: empty day cells stop offering "add a load / draft" and event
   * bars stop opening the event popover. For a board mounted somewhere that
   * cannot write (the dispatcher detail page), where an offered form whose
   * handler does nothing would swallow what the user typed. The entity links
   * inside the rows keep working.
   */
  readOnly?: boolean;
}

export function SpreadsheetWeekView({
  currentDate,
  events,
  drivers,
  isLoading,
  onEventSelect,
  onEventCreate,
  onDraftCreate,
  onEventTypeCreate,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  onOpenLoad,
  onOpenDriver,
  onOpenTruck,
  onOpenTrailer,
  readOnly = false,
}: SpreadsheetWeekViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreTriggerRef = useRef<HTMLDivElement>(null);
  /* The horizontal scroller is also the "space available" box, so the board is
     measured against exactly what it may occupy. */
  const viewportRef = useRef<HTMLDivElement>(null);
  // One company's targets; null under several companies with none chosen.
  const targets = useWeekTargets();

  // Infinite scroll — same wiring as WeekView.
  useEffect(() => {
    if (!hasMore || !onLoadMore || isLoadingMore || isLoading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        if (target && target.isIntersecting && hasMore && !isLoadingMore) {
          onLoadMore();
        }
      },
      { root: scrollContainerRef.current, rootMargin: "100px", threshold: 0.1 },
    );
    const trigger = loadMoreTriggerRef.current;
    if (trigger) observer.observe(trigger);
    return () => {
      if (trigger) observer.unobserve(trigger);
    };
  }, [hasMore, isLoadingMore, onLoadMore, isLoading]);

  const days = useMemo(() => getWeekDays(currentDate), [currentDate]);

  const identityWidths = useContentColumnWidths(viewportRef, drivers);
  const dayWidth = useStretchedDayWidth(viewportRef, days.length, identityWidths);

  const eventsByDriver = useMemo(() => groupEventsByDriver(events, drivers), [events, drivers]);

  const driversByDispatcher = useMemo(() => groupDriversByDispatcher(drivers), [drivers]);

  /* Per-ROW revenue / miles straight from the API, mirroring WeekView. Keyed by
     `driverRowKey`, not by driver id: a driver listed under two dispatchers has
     two sets of figures, and an id-keyed map keeps only the last one — which
     also silently subtracted that driver from their dispatcher's total. */
  const driverTotals = useMemo(() => {
    const totals: Record<string, { revenue: number; miles: number }> = {};
    drivers.forEach((driver) => {
      totals[driverRowKey(driver)] = driverMetrics(driver);
    });
    return totals;
  }, [drivers]);

  /* The shared, tested helper rather than a local copy: it sums each driver
     object directly instead of looking rows up in a keyed map, so it cannot
     drift out of step with how rows are keyed. The local copy summed
     `driverTotals[d.id]`, which is how a dispatcher whose driver also appeared
     under Unassigned came out short by that driver's whole revenue. */
  const dispatcherTotals = useMemo(
    () => computeDispatcherTotals(driversByDispatcher),
    [driversByDispatcher],
  );

  return (
    <div
      data-slot="spreadsheet-week-view"
      ref={viewportRef}
      /* One scroller for header AND body together, so they can never drift
         apart horizontally. It only engages below the board's minimum width —
         above that the day columns have already grown to fill it. */
      className="flex h-full min-h-0 flex-col overflow-x-auto text-xs"
    >
      {/* Outer frame around the table. It hugs the content — `max-h-full`, not
          `h-full` — so a short week ends where its last driver does and the
          frame's bottom rule closes the last row; the space below is the page,
          not an empty boxed area. A long week still scrolls inside. */}
      <div className="gb-frame flex max-h-full min-h-0 w-full min-w-max flex-col">
        {/* Header — the sheet's two blocks: days on green, totals on blue. */}
        <div className="gb-line-b flex shrink-0 text-[11px] leading-tight">
          <HeaderCell width={COL.idx} className="gb-head-day" />
          <HeaderCell
            width={identityWidths.name}
            className="gb-head-day justify-start pr-2 pl-3 text-left"
          >
            Driver Name
          </HeaderCell>
          <HeaderCell
            width={identityWidths.truck}
            className="gb-head-day justify-start px-2 text-left"
          >
            Truck #
          </HeaderCell>
          <HeaderCell
            width={identityWidths.trailer}
            className="gb-head-day justify-start px-2 text-left"
          >
            Trailer #
          </HeaderCell>
          <HeaderCell width={COL.label} className="gb-head-day" />
          {days.map((day) => (
            <HeaderCell
              key={day.toISOString()}
              width={dayWidth}
              data-today={isToday(day) || undefined}
              className="gb-head-day uppercase data-today:underline data-today:underline-offset-4"
            >
              {format(day, "d MMMM")}
            </HeaderCell>
          ))}
          <HeaderCell width={COL.gross} className="gb-head-metric">
            Gross
          </HeaderCell>
          <HeaderCell width={COL.reach} className="gb-head-metric">
            Plan Reach
          </HeaderCell>
          <HeaderCell width={COL.miles} className="gb-head-metric">
            Total Miles
          </HeaderCell>
          <HeaderCell width={COL.perMile} className="gb-head-metric">
            Per mile
          </HeaderCell>
          <HeaderCell width={COL.balance} className="gb-head-metric" last>
            Total Gross / balance
          </HeaderCell>
        </div>

        {/* Body */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden min-h-0">
          {isLoading ? (
            <div className="w-full p-1 space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-[66px] w-full" />
              ))}
            </div>
          ) : (
            Object.entries(driversByDispatcher).map(([dispatcherName, dispatcherDrivers]) => {
              const groupTotal = dispatcherTotals[dispatcherName] || { revenue: 0, miles: 0 };
              const groupReach =
                targets && groupTotal.revenue - dispatcherDrivers.length * targets.grossTarget;
              const groupPerMile = groupTotal.miles > 0 ? groupTotal.revenue / groupTotal.miles : 0;

              return (
                <Collapsible key={dispatcherName} defaultOpen className="group/collapsible">
                  <CollapsibleTrigger asChild>
                    <div className="gb-group gb-line-b gb-line-t flex h-8 cursor-pointer items-stretch transition-colors">
                      <div
                        className="gb-line-r flex shrink-0 items-center justify-center"
                        style={{ width: COL.idx }}
                      >
                        {dispatcherDrivers.length}
                      </div>
                      <div
                        /* The band's name sits at the left edge of the span the
                           sheet merges it across — a dispatcher is a heading for
                           the rows under it, and a heading starts where they do. */
                        className="gb-line-r flex shrink-0 items-center justify-start gap-1.5 px-2"
                        style={{
                          width:
                            identityWidths.name +
                            identityWidths.truck +
                            identityWidths.trailer +
                            COL.label +
                            days.length * dayWidth,
                        }}
                      >
                        <RiArrowDownSLine className="h-4 w-4 transition-transform duration-200 group-data-[state=closed]/collapsible:-rotate-90" />
                        <span className="uppercase tracking-wide">{dispatcherName}</span>
                      </div>
                      <GroupTotalCell width={COL.gross}>
                        {fmtMoney(groupTotal.revenue)}
                      </GroupTotalCell>
                      <GroupTotalCell width={COL.reach}>
                        {groupReach === null ? (
                          <span className="text-label-tertiary" title={NO_TARGETS_HINT}>
                            —
                          </span>
                        ) : (
                          <span className={groupReach < 0 ? "gb-negative" : undefined}>
                            {signedMoney(groupReach)}
                          </span>
                        )}
                      </GroupTotalCell>
                      <GroupTotalCell width={COL.miles}>
                        {groupTotal.miles.toLocaleString()}
                      </GroupTotalCell>
                      <GroupTotalCell width={COL.perMile}>
                        ${groupPerMile.toFixed(2)}
                      </GroupTotalCell>
                      <div className="shrink-0" style={{ width: COL.balance }} />
                    </div>
                  </CollapsibleTrigger>

                  <CollapsibleContent>
                    {/* A failed chunk load or jspreadsheet build only takes this
                        group's rows down; "Try again" remounts the body (F067). */}
                    <ReportingBoundary
                      name="calendar-spreadsheet"
                      tags={{ surface: "spreadsheet" }}
                      fallbackClassName="m-1"
                    >
                      <Suspense
                        fallback={<GroupBodyFallback rowCount={dispatcherDrivers.length} />}
                      >
                        <SpreadsheetGroupBody
                          drivers={dispatcherDrivers}
                          days={days}
                          dayWidth={dayWidth}
                          identityWidths={identityWidths}
                          eventsByDriver={eventsByDriver}
                          driverTotals={driverTotals}
                          targets={targets}
                          onEventSelect={onEventSelect}
                          onEventCreate={onEventCreate}
                          onDraftCreate={onDraftCreate}
                          onEventTypeCreate={onEventTypeCreate}
                          onOpenLoad={onOpenLoad}
                          onOpenDriver={onOpenDriver}
                          onOpenTruck={onOpenTruck}
                          onOpenTrailer={onOpenTrailer}
                          readOnly={readOnly}
                        />
                      </Suspense>
                    </ReportingBoundary>
                  </CollapsibleContent>
                </Collapsible>
              );
            })
          )}

          {/* Infinite scroll trigger */}
          {!isLoading && hasMore && (
            <div ref={loadMoreTriggerRef} className="flex justify-center py-4">
              {isLoadingMore && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Spinner className="h-4 w-4" />
                  <span>Loading more...</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Skeleton shown while the lazy jspreadsheet body chunk loads — one bar per
// driver so the group keeps its height and the layout doesn't jump.
function GroupBodyFallback({ rowCount }: { rowCount: number }) {
  return (
    <div className="space-y-px p-1">
      {Array.from({ length: Math.max(rowCount, 1) }).map((_, i) => (
        <Skeleton key={i} className="h-[64px] w-full" />
      ))}
    </div>
  );
}

function HeaderCell({
  width,
  children,
  className,
  last,
  ...rest
}: {
  width: number;
  children?: React.ReactNode;
  className?: string;
  last?: boolean;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex min-h-11 shrink-0 items-center justify-center px-1 py-2 text-center leading-tight",
        !last && "gb-line-r",
        className,
      )}
      style={{ width }}
      {...rest}
    >
      {children}
    </div>
  );
}

function GroupTotalCell({ width, children }: { width: number; children: React.ReactNode }) {
  return (
    <div
      className="gb-line-r flex shrink-0 items-center justify-center px-2 tabular-nums"
      style={{ width }}
    >
      {children}
    </div>
  );
}
