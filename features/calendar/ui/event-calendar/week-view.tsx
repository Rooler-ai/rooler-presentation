"use client";

import { useCallback, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { format, isToday } from "date-fns";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/kibo-ui/spinner";
import { DriverContractIndicator, RatingStars } from "@/shared/ui";
import { IconChevronDown, IconTruck01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { useSyncedScrollX } from "@/shared/hooks";
import { getDriverContractIndicatorText } from "@/shared/lib/driver-contract-indicators";
import { NO_TARGETS_HINT, useWeekTargets, type WeekTargets } from "../../model/week-targets";

import { WEEK_DAY_MIN, WEEK_ROW_H, WeekDriverStrip, weekStripHeight } from "./week-driver-strip";
import { WEEK_REACH_COL, WEEK_TOTALS_COL, WeekTotalsCells } from "./week-totals-cells";
import { fmtMoney, signedMoney } from "./spreadsheet-week-view.shared";
import {
  computeDispatcherTotals,
  driverMetrics,
  driverRowKey,
  getWeekDays,
  groupDriversByDispatcher,
  groupEventsByDriver,
  layoutDriverEvents,
  type DispatcherTotals,
} from "../../lib/week-view-math";
import type { CalendarEvent, Driver } from "../../model/types";

/* Figma 4984:78894. A row's height comes from its strip (`weekStripHeight`):
   one 70px track per layer of overlapping events. */
const DRIVER_COL = 220;
const DAY_MIN = WEEK_DAY_MIN;
const TOTALS_COL = WEEK_TOTALS_COL;
const REACH_COL = WEEK_REACH_COL;
/* A dispatcher card's chrome on each side of its body: 1px border + 4px
   padding + the body's own 1px border. The header row (1px border, no card)
   widens its pinned cells by the rest so every column line runs straight. */
const CARD_INSET = 6;
const HEADER_DRIVER_W = DRIVER_COL + CARD_INSET - 1;
const HEADER_REACH_W = REACH_COL + CARD_INSET - 1;

/** The design's trailer glyph (a fixed-colour PNG), painted in `currentColor`. */
const TRAILER_GLYPH: CSSProperties = {
  maskImage: "url(/assets/trailer.png)",
  WebkitMaskImage: "url(/assets/trailer.png)",
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
  maskPosition: "center",
  WebkitMaskPosition: "center",
};

interface WeekViewProps {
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
}

export function WeekView({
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
  isSearchMode = false,
}: WeekViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreTriggerRef = useRef<HTMLDivElement>(null);
  // One company's targets; null under several companies with none chosen.
  const targets = useWeekTargets();

  // The day columns scroll sideways between the pinned Drivers and Totals
  // columns — in the header and in every dispatcher card, all as one.
  const { containerRef: syncContainerRef, stripRef, stripProps } = useSyncedScrollX();
  const setScrollContainer = useCallback(
    (node: HTMLDivElement | null) => {
      scrollContainerRef.current = node;
      syncContainerRef(node);
    },
    [syncContainerRef],
  );

  // Infinite scroll using IntersectionObserver
  useEffect(() => {
    if (!hasMore || !onLoadMore || isLoadingMore || isLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        if (target && target.isIntersecting && hasMore && !isLoadingMore) {
          onLoadMore();
        }
      },
      {
        root: scrollContainerRef.current,
        rootMargin: "100px",
        threshold: 0.1,
      },
    );

    const trigger = loadMoreTriggerRef.current;
    if (trigger) {
      observer.observe(trigger);
    }

    return () => {
      if (trigger) {
        observer.unobserve(trigger);
      }
    };
  }, [hasMore, isLoadingMore, onLoadMore, isLoading]);

  const days = useMemo(() => getWeekDays(currentDate), [currentDate]);
  const stripMinWidth = days.length * DAY_MIN;

  // Group events by driver - only by their START day
  const eventsByDriver = useMemo(
    () => groupEventsByDriver(events, drivers, true),
    [events, drivers],
  );

  // Group drivers by dispatcher
  const driversByDispatcher = useMemo(() => groupDriversByDispatcher(drivers), [drivers]);

  // Dispatcher totals: the API's per-driver numbers added up, not recomputed
  // from the rendered cards.
  const dispatcherTotals = useMemo(
    () => computeDispatcherTotals(driversByDispatcher),
    [driversByDispatcher],
  );

  // Every row of a group needs its height in all three columns at once.
  const rowLayout = (driver: Driver) => {
    const driverEvents = eventsByDriver[driverRowKey(driver)] || [];
    const layout = layoutDriverEvents(driverEvents);
    return { driverEvents, layout, height: weekStripHeight(layout) };
  };

  return (
    <div
      ref={setScrollContainer}
      data-slot="week-view"
      className="flex h-full min-h-0 flex-col overflow-y-auto"
    >
      {/* Column headers — pinned to the top while the groups scroll under them. */}
      <div className="sticky top-0 z-30 shrink-0 bg-surface pb-1">
        <div className="flex h-11 overflow-hidden rounded-2xl border border-line bg-surface">
          <HeaderCell style={{ width: HEADER_DRIVER_W }}>Drivers</HeaderCell>
          <div
            ref={stripRef}
            {...stripProps}
            className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div className="flex h-full" style={{ minWidth: stripMinWidth }}>
              {days.map((day) => (
                <HeaderCell
                  key={day.toISOString()}
                  className="flex-1 basis-0 border-l border-line data-today:text-label"
                  style={{ minWidth: DAY_MIN }}
                  data-today={isToday(day) || undefined}
                >
                  {format(day, "EEE dd")}
                </HeaderCell>
              ))}
            </div>
          </div>
          <div className="relative flex shrink-0 bg-surface shadow-pinned-column">
            <HeaderCell className="border-r border-line" style={{ width: TOTALS_COL }}>
              Totals
            </HeaderCell>
            <HeaderCell style={{ width: HEADER_REACH_W }}>Reach / Balance</HeaderCell>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        {isLoading ? (
          <WeekViewSkeleton />
        ) : (
          Object.entries(driversByDispatcher).map(([dispatcherName, dispatcherDrivers]) => {
            const rows = dispatcherDrivers.map((driver) => ({ driver, ...rowLayout(driver) }));

            return (
              <Collapsible
                key={dispatcherName}
                defaultOpen
                className="group/collapsible rounded-2xl border border-line bg-surface-card p-1"
              >
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex h-9 w-full cursor-pointer items-center justify-between gap-4 bg-surface-secondary px-2 text-left select-none"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <IconChevronDown className="size-5 shrink-0 text-label-secondary transition-transform duration-200 group-data-[state=closed]/collapsible:-rotate-90" />
                      <span className="truncate text-base leading-5 font-semibold text-label">
                        {dispatcherName}
                      </span>
                      <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface px-1.5 text-xs font-semibold text-label-secondary">
                        {dispatcherDrivers.length}
                      </span>
                    </span>
                    {/* Open or folded, the bar answers "how is this dispatcher doing". */}
                    <GroupTotals
                      totals={dispatcherTotals[dispatcherName]}
                      grossTarget={targets && dispatcherDrivers.length * targets.grossTarget}
                    />
                  </button>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <div className="flex overflow-hidden rounded-[14px] border border-line bg-surface">
                    {/* Drivers — pinned left */}
                    <div className="shrink-0" style={{ width: DRIVER_COL }}>
                      {rows.map(({ driver, height }) => (
                        <DriverCell
                          key={driverRowKey(driver)}
                          driver={driver}
                          height={height}
                          onOpenDriver={onOpenDriver}
                          onOpenTruck={onOpenTruck}
                          onOpenTrailer={onOpenTrailer}
                        />
                      ))}
                    </div>

                    {/* Days — the shared horizontal scroll. No scrollbar of its own:
                        the one at the bottom of the board stands for every card. */}
                    <div
                      ref={stripRef}
                      {...stripProps}
                      className="isolate min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      <div style={{ minWidth: stripMinWidth }}>
                        {rows.map(({ driver, driverEvents, layout }, rowIndex) => (
                          <WeekDriverStrip
                            key={driverRowKey(driver)}
                            className="border-t border-line first:border-t-0"
                            driverId={driver.id}
                            days={days}
                            events={driverEvents}
                            layout={layout}
                            overlapTopRule={rowIndex > 0}
                            isSearchMode={isSearchMode}
                            onEventSelect={onEventSelect}
                            onEventCreate={onEventCreate}
                            onDraftCreate={onDraftCreate}
                            onEventTypeCreate={onEventTypeCreate}
                            onOpenLoad={onOpenLoad}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Totals + Reach / Balance — pinned right */}
                    <div className="relative shrink-0 bg-surface shadow-pinned-column">
                      {rows.map(({ driver, height }) => (
                        <DriverTotalsCells
                          key={driverRowKey(driver)}
                          driver={driver}
                          height={height}
                          targets={targets}
                        />
                      ))}
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })
        )}

        {/* Infinite scroll trigger */}
        {!isLoading && hasMore && (
          <div ref={loadMoreTriggerRef} className="flex justify-center py-4">
            {isLoadingMore && (
              <div className="flex items-center gap-2 text-sm text-label-secondary">
                <Spinner className="h-4 w-4" />
                <span>Loading more...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* The board's one horizontal scrollbar, pinned to the bottom under the
          day columns — a strip like the others, so the sync hook moves it with
          them and it moves them; the header and every card hide their own. */}
      <div className="sticky bottom-0 z-30 flex shrink-0 bg-surface">
        <div className="shrink-0" style={{ width: HEADER_DRIVER_W }} />
        <div
          ref={stripRef}
          {...stripProps}
          aria-label="Scroll the days"
          className="h-4 min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
        >
          <div className="h-full" style={{ minWidth: stripMinWidth }} />
        </div>
        <div className="shrink-0" style={{ width: TOTALS_COL + HEADER_REACH_W }} />
      </div>
    </div>
  );
}

function HeaderCell({
  children,
  className,
  ...rest
}: { children?: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex h-full shrink-0 items-center px-3 text-sm leading-5 font-semibold whitespace-nowrap text-label-tertiary",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * `Gross · $/Mile · Miles · Reach` on a dispatcher's bar (Figma 5057:93627),
 * open or folded — the Alternative Calendar's group band shows the same figures.
 * Reach is gross against the weekly target of every driver in the group —
 * "—" when no company's target applies (several selected, none chosen).
 */
function GroupTotals({
  totals,
  grossTarget,
}: {
  totals: DispatcherTotals | undefined;
  grossTarget: number | null;
}) {
  const { revenue = 0, miles = 0, rpm = 0 } = totals ?? {};
  const reach = grossTarget === null ? null : revenue - grossTarget;
  return (
    <span
      className="flex shrink-0 items-center gap-2 text-sm leading-[18px] font-medium whitespace-nowrap"
      title={
        grossTarget === null
          ? NO_TARGETS_HINT
          : `Reach: gross − $${grossTarget.toLocaleString()} (drivers × weekly target)`
      }
    >
      <GroupStat label="Gross:" value={fmtMoney(revenue)} />
      <span className="h-3.5 w-px bg-line" aria-hidden />
      <GroupStat label="$/Mile:" value={`$${rpm.toFixed(2)}`} />
      <span className="h-3.5 w-px bg-line" aria-hidden />
      <GroupStat label="Miles:" value={miles.toLocaleString()} />
      <span className="h-3.5 w-px bg-line" aria-hidden />
      <span className="flex items-center gap-0.5">
        <span className="text-label-secondary">Reach:</span>
        {reach === null ? (
          <span className="text-label-tertiary">—</span>
        ) : (
          <span className={reach >= 0 ? "text-accent-green" : "text-accent-red"}>
            {signedMoney(reach)}
          </span>
        )}
      </span>
    </span>
  );
}

function GroupStat({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex items-center gap-0.5">
      <span className="text-label-secondary">{label}</span>
      <span className="text-label">{value}</span>
    </span>
  );
}

/** A truck / trailer reference under the driver's name — a link when it can open. */
function AssetRef({
  icon,
  label,
  onOpen,
}: {
  icon: ReactNode;
  label: string;
  onOpen?: () => void;
}) {
  const content = (
    <>
      {icon}
      <span className="truncate">{label}</span>
    </>
  );
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-w-0 cursor-pointer items-center gap-1 hover:text-label"
    >
      {content}
    </button>
  ) : (
    <span className="flex min-w-0 items-center gap-1">{content}</span>
  );
}

function DriverCell({
  driver,
  height,
  onOpenDriver,
  onOpenTruck,
  onOpenTrailer,
}: {
  driver: Driver;
  height: number;
  onOpenDriver?: (driverId: string) => void;
  onOpenTruck?: (truckId: string) => void;
  onOpenTrailer?: (trailerId: string) => void;
}) {
  const truckNumber =
    driver.truckNumber && driver.truckNumber !== "N/A" ? driver.truckNumber : null;
  const trailerNumber =
    driver.trailerNumber && driver.trailerNumber !== "N/A" ? driver.trailerNumber : null;
  // The pill hugs whatever sits at its left: the round contract badge (laid
  // over the pill's own border, as in Figma), the no-contract triangle, or nothing.
  const pillInset =
    driver.hasActiveContract === false
      ? "pl-1"
      : getDriverContractIndicatorText(driver.contractType)
        ? "[&>:first-child]:-my-px [&>:first-child]:-ml-px"
        : "pl-2";

  return (
    <div
      className="flex flex-col justify-center gap-1.5 border-t border-line px-3 py-2 first:border-t-0"
      style={{ height }}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div
          className={cn(
            "flex min-w-0 items-center gap-1 rounded-full border border-line pr-2",
            pillInset,
          )}
        >
          <DriverContractIndicator
            variant="circle"
            contractType={driver.contractType}
            hasActiveContract={driver.hasActiveContract}
            driverUuid={driver.id}
            contractUuid={driver.contractUuid}
          />
          {onOpenDriver ? (
            <button
              type="button"
              onClick={() => onOpenDriver(driver.id)}
              className="min-w-0 cursor-pointer truncate text-sm leading-5 font-medium text-label hover:underline"
            >
              {driver.name}
            </button>
          ) : (
            <span className="min-w-0 truncate text-sm leading-5 font-medium text-label">
              {driver.name}
            </span>
          )}
        </div>
        {driver.rating != null && (
          <RatingStars rating={driver.rating} className="shrink-0 gap-px [&>svg]:size-1.5" />
        )}
      </div>

      {(truckNumber || trailerNumber) && (
        <div className="flex min-w-0 items-center gap-2 text-xs leading-4 font-medium text-label-secondary">
          {truckNumber && (
            <AssetRef
              icon={<IconTruck01 className="size-3.5 shrink-0" />}
              label={truckNumber}
              onOpen={
                driver.truckId && onOpenTruck ? () => onOpenTruck(driver.truckId!) : undefined
              }
            />
          )}
          {truckNumber && trailerNumber && (
            <span className="h-3.5 w-px shrink-0 bg-line" aria-hidden />
          )}
          {trailerNumber && (
            <AssetRef
              icon={
                <span className="size-3.5 shrink-0 bg-current" style={TRAILER_GLYPH} aria-hidden />
              }
              label={trailerNumber}
              onOpen={
                driver.trailerId && onOpenTrailer
                  ? () => onOpenTrailer(driver.trailerId!)
                  : undefined
              }
            />
          )}
        </div>
      )}
    </div>
  );
}

/** The row's Totals and Reach / Balance cells — the API's week figures for this driver. */
function DriverTotalsCells({
  driver,
  height,
  targets,
}: {
  driver: Driver;
  height: number;
  targets: WeekTargets | null;
}) {
  // The API's totals for this driver's week — not a sum of the cards.
  const { revenue, miles } = driverMetrics(driver);

  return (
    <div className="flex border-t border-line first:border-t-0" style={{ height }}>
      <WeekTotalsCells
        revenue={revenue}
        miles={miles}
        targets={targets}
        totalsWidth={TOTALS_COL}
        reachWidth={REACH_COL}
      />
    </div>
  );
}

/** Placeholder cards while the board loads — the real groups' shape. */
function WeekViewSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-line bg-surface-card p-1">
          <div className="flex h-9 items-center gap-2 px-2">
            <Skeleton className="size-5 rounded" />
            <Skeleton className="h-4 w-36" />
            <Skeleton className="size-6 rounded-full" />
          </div>
          <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
            {Array.from({ length: 2 }).map((_, j) => (
              <div
                key={j}
                className="flex items-center gap-6 border-t border-line px-3 first:border-t-0"
                style={{ height: WEEK_ROW_H }}
              >
                <div className="flex shrink-0 flex-col gap-2" style={{ width: DRIVER_COL - 24 }}>
                  <Skeleton className="h-5 w-36 rounded-full" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-11 w-44" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
