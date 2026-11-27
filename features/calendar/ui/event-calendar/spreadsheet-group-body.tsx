"use client";

/**
 * Driver rows for one dispatcher, rendered through a `@jspreadsheet-ce/react`
 * worksheet. jspreadsheet owns the <table>/<td> skeleton (columns, widths, row
 * heights); every cell's visible content is a React portal so drag-and-drop, the
 * "create draft/event" dropdowns, colored status cells and clickable links keep
 * working exactly as in the old hand-built grid.
 *
 * Lazy-loaded by spreadsheet-week-view.tsx (React.lazy) so the jspreadsheet
 * bundle + CSS stay out of the main/server chunk until the Alternative Calendar
 * is actually shown — mirroring DataGridSpreadsheet.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isToday } from "date-fns";
import { jspreadsheet } from "@jspreadsheet-ce/react";

import "jspreadsheet-ce/dist/jspreadsheet.css";
import "jsuites/dist/jsuites.css";
import "./spreadsheet-week-view.css";

import { cn } from "@/shared/lib/cn";
import { driverRowKey } from "../../lib/week-view-math";
import type { ContentColumnWidths } from "../../lib/use-content-column-widths";
import { logger, reportError } from "@/shared/lib";
import { CompanyBadge, DriverContractIndicator, useShowCompanyColumn } from "@/shared/ui";
import { stripRateSuffix } from "../../lib/utils";
import { AssignmentSnapshotMark } from "./assignment-snapshot-mark";
import { DayCreateCell } from "./day-create-cell";
import { EventNotesPopover } from "./event-notes-popover";
import type { CalendarEvent, Driver } from "../../model/types";
import { NO_TARGETS_HINT, type WeekTargets } from "../../model/week-targets";
import {
  COL,
  ENROUTE_BLUE,
  ROW_H,
  SUB_ROW_H,
  fmtMoney,
  planRowDetails,
  resolveCell,
  signedFill,
  signedMoney,
  signedTint,
  statusColorClasses,
  type DayCell,
  type RowPlan,
} from "./spreadsheet-week-view.shared";

/* The sheet's cells are 66px and gridded, so the note badge sits tight in the
   corner with a surface-tinted hover instead of EventItem's white wash — a
   white wash is invisible on an uncoloured load cell. */
const SHEET_NOTE_TRIGGER_CLASS =
  "absolute top-0 right-0 z-20 cursor-pointer rounded-bl p-px hover:bg-black/10";

const DAY_COUNT = 7;
// Column order projected into the jspreadsheet worksheet:
//   0 idx · 1 name · 2 truck · 3 trailer · 4 labels · 5…11 days · 12…16 totals
// Day columns occupy indices DAY_START … DAY_START + 6; everything else is
// keyed by index, so this constant is what keeps the renderer's `x ===` checks
// honest when a column is inserted.
const DAY_START = 5;
const LAST_COL = DAY_START + DAY_COUNT + 4; // balance (last) column index = 16

/**
 * The day columns stretch (`useStretchedDayWidth`); the three identity columns
 * are sized by their content (`useContentColumnWidths`); the rest are fixed.
 */
const buildColumnWidths = (dayWidth: number, identity: ContentColumnWidths): number[] => [
  COL.idx,
  identity.name,
  identity.truck,
  identity.trailer,
  COL.label,
  ...Array.from({ length: DAY_COUNT }, () => dayWidth),
  COL.gross,
  COL.reach,
  COL.miles,
  COL.perMile,
  COL.balance,
];

const DEFAULT_IDENTITY: ContentColumnWidths = {
  name: COL.name,
  truck: COL.truck,
  trailer: COL.trailer,
};

const COLUMN_COUNT = buildColumnWidths(COL.day, DEFAULT_IDENTITY).length;

interface SpreadsheetGroupBodyProps {
  drivers: Driver[];
  days: Date[];
  eventsByDriver: Record<string, CalendarEvent[]>;
  driverTotals: Record<string, { revenue: number; miles: number }>;
  /** `useWeekTargets()` — null when no company's target applies (Reach / Balance "—"). */
  targets: WeekTargets | null;
  onEventSelect: (event: CalendarEvent, position: { x: number; y: number }) => void;
  onEventCreate: (startTime: Date, driverId?: string, position?: { x: number; y: number }) => void;
  onDraftCreate?: (startTime: Date, driverId: string, rate: number, miles: number) => void;
  onEventTypeCreate?: (startTime: Date, driverId: string, eventType: string) => void;
  onOpenLoad?: (loadId: string) => void;
  onOpenDriver?: (driverId: string) => void;
  onOpenTruck?: (truckId: string) => void;
  onOpenTrailer?: (trailerId: string) => void;
  /** Measured day-column width — the board stretches to the space it is given. */
  dayWidth: number;
  /** Name / truck / trailer widths, sized to the longest value on the board. */
  identityWidths: ContentColumnWidths;
  /** Report mode — see `SpreadsheetWeekView`'s own `readOnly`. */
  readOnly?: boolean;
}

interface CellHost {
  host: HTMLElement;
  x: number; // column index
  y: number; // row (driver) index
}

const makeEmptyData = (rows: number): string[][] =>
  Array.from({ length: rows }, () => Array.from({ length: COLUMN_COUNT }, () => ""));

export default function SpreadsheetGroupBody({
  drivers,
  days,
  eventsByDriver,
  driverTotals,
  targets,
  onEventSelect,
  onEventCreate,
  onDraftCreate,
  onEventTypeCreate,
  onOpenLoad,
  onOpenDriver,
  onOpenTruck,
  onOpenTrailer,
  dayWidth,
  identityWidths,
  readOnly = false,
}: SpreadsheetGroupBodyProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<ReturnType<typeof jspreadsheet> | null>(null);
  const [hosts, setHosts] = useState<CellHost[]>([]);

  // Latest driver count, read inside the build effect without re-triggering it.
  const driverCountRef = useRef(drivers.length);
  driverCountRef.current = drivers.length;

  // Column defs are fixed (4 + 7 day + 5 columns never change), so the sheet is
  // built once per mount. The `render` callback clears jspreadsheet's own text
  // and tags the <td> with its grid coordinates so the portal collector can find
  // it (own attrs — we don't touch jspreadsheet's internal data-x/data-y).
  /* Widths live in a ref, not in `columns`: rebuilding the worksheet on every
     resize would tear down and re-portal every cell. `pinColumnWidths` writes
     the current values straight onto the <colgroup> instead. */
  const columnWidths = useMemo(
    () => buildColumnWidths(dayWidth, identityWidths),
    [dayWidth, identityWidths],
  );
  const columnWidthsRef = useRef(columnWidths);
  columnWidthsRef.current = columnWidths;

  const columns = useMemo(
    () =>
      buildColumnWidths(COL.day, DEFAULT_IDENTITY).map((width) => ({
        width,
        title: "",
        render: (cell: HTMLTableCellElement, _value: unknown, x: number, y: number) => {
          cell.textContent = "";
          cell.classList.add("jss-react-cell");
          cell.setAttribute("data-cx", String(x));
          cell.setAttribute("data-cy", String(y));
        },
      })),
    [],
  );

  const collectHosts = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const tds = container.querySelectorAll<HTMLElement>("td[data-cx]");
    const next: CellHost[] = [];
    tds.forEach((host) => {
      const x = Number(host.getAttribute("data-cx"));
      const y = Number(host.getAttribute("data-cy"));
      if (Number.isNaN(x) || Number.isNaN(y)) return;
      next.push({ host, x, y });
    });
    setHosts(next);
  }, []);

  // jspreadsheet doesn't reliably honour the column widths / `table-layout: fixed`
  // from CSS, and its row-number column doesn't collapse via `display:none` on a
  // <col> — so body columns drift out of line with the custom header. Pin the
  // layout on the DOM directly: fixed layout, a zero-width row-number column, and
  // every data column locked to its COLUMN_WIDTHS value (single source shared with
  // the header). Re-run after every (re)build since `setData` recreates the table.
  const pinColumnWidths = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const table = container.querySelector<HTMLTableElement>("table.jss_worksheet");
    if (!table) return;
    table.style.tableLayout = "fixed";
    const cols = table.querySelectorAll<HTMLTableColElement>("colgroup > col");
    // cols[0] is jspreadsheet's row-number column — collapse it to zero width.
    if (cols[0]) {
      cols[0].setAttribute("width", "0");
      cols[0].style.width = "0px";
    }
    const widths = columnWidthsRef.current;
    widths.forEach((width, i) => {
      const col = cols[i + 1];
      if (!col) return;
      col.setAttribute("width", String(width));
      col.style.width = `${width}px`;
    });
    table.style.width = `${widths.reduce((sum, w) => sum + w, 0)}px`;
  }, []);

  /* A resize only re-pins the column widths — the worksheet itself stands. */
  useEffect(() => {
    pinColumnWidths();
  }, [dayWidth, identityWidths, pinColumnWidths]);

  // A failed build is re-thrown from render — an effect cannot reach a
  // boundary — so the `calendar-spreadsheet` boundary shows its fallback
  // instead of an empty group (F067).
  const [buildError, setBuildError] = useState<Error | null>(null);
  if (buildError) throw buildError;

  // Build the worksheet once. StrictMode-safe teardown mirrors DataGridSpreadsheet:
  // jspreadsheet's destroy leaves the old <table> behind, so we clear the
  // container ourselves to avoid stacking a second sheet on remount.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const buildSheet = () =>
      jspreadsheet(container, {
        tabs: false,
        toolbar: false,
        about: false,
        // Suppress the right-click menu (insert/delete row) — the sheet is read-only.
        // Returning an empty (truthy) array overrides the default menu with nothing;
        // a falsy return would keep jspreadsheet's default menu.
        contextMenu: () => [],
        worksheets: [
          {
            data: makeEmptyData(Math.max(driverCountRef.current, 1)),
            columns,
            editable: false,
            columnDrag: false,
            columnSorting: false,
            tableOverflow: false,
            defaultRowHeight: ROW_H,
            minDimensions: [COLUMN_COUNT, driverCountRef.current],
          },
        ],
      });

    try {
      instanceRef.current = buildSheet();
    } catch (caught) {
      const error = caught instanceof Error ? caught : new Error(String(caught));
      // Reported here with the surface tag; the boundary this is re-thrown to
      // sees the marker and does not send it again.
      reportError(error, {
        tags: { surface: "spreadsheet", calendar: "week-view" },
        extra: { rowCount: driverCountRef.current },
      });
      // jspreadsheet may have left a half-built <table> behind.
      container.innerHTML = "";
      setBuildError(error);
      return;
    }

    instanceRef.current?.[0]?.hideIndex();
    pinColumnWidths();
    collectHosts();

    return () => {
      try {
        jspreadsheet.destroy(container as Parameters<typeof jspreadsheet.destroy>[0], true);
      } catch (error) {
        // Expected on a double cleanup (StrictMode / fast remount): the instance is
        // already gone and the container is wiped below anyway — trail only (F054).
        logger.addBreadcrumb({
          category: "calendar.spreadsheet",
          message: "jspreadsheet destroy skipped — instance already gone",
          data: { name: error instanceof Error ? error.name : typeof error },
          level: "warning",
        });
      }
      container.innerHTML = "";
      instanceRef.current = null;
    };
  }, [columns, collectHosts, pinColumnWidths]);

  // Re-sync the sheet's row count when drivers are added/removed (e.g. infinite
  // scroll). `setData` recreates the <td>s, so re-collect portal hosts after.
  // Event/total changes for the same drivers need
  // no setData — those portals just re-render with fresh props.
  const dataSignature = drivers.map((d) => d.id).join("|");
  const isFirstSync = useRef(true);
  useEffect(() => {
    if (isFirstSync.current) {
      isFirstSync.current = false;
      return;
    }
    const worksheet = instanceRef.current?.[0];
    if (!worksheet) return;
    worksheet.setData(makeEmptyData(Math.max(drivers.length, 1)));
    worksheet.hideIndex();
    pinColumnWidths();
    collectHosts();
  }, [dataSignature, drivers.length, collectHosts, pinColumnWidths]);

  /* Which column each item's figures go in is a decision about the whole ROW —
     a cell cannot make it alone — so it is planned once per driver here rather
     than seven times per row inside `renderGroupCell`. */
  const rowPlans = useMemo(() => {
    const plans: Record<string, RowPlan> = {};
    drivers.forEach((driver) => {
      const key = driverRowKey(driver);
      plans[key] = planRowDetails(eventsByDriver[key] || [], days);
    });
    return plans;
  }, [drivers, eventsByDriver, days]);

  return (
    <>
      <div ref={containerRef} className="spreadsheet-week-view" />
      {hosts.map(({ host, x, y }) => {
        const driver = drivers[y];
        if (!driver) return null;
        const plan = rowPlans[driverRowKey(driver)] ?? { detailsColumn: {} };
        return createPortal(
          renderGroupCell({
            x,
            index: y,
            isLastRow: y === drivers.length - 1,
            driver,
            days,
            driverEvents: eventsByDriver[driverRowKey(driver)] || [],
            plan,
            totals: driverTotals[driverRowKey(driver)] || { revenue: 0, miles: 0 },
            targets,
            onEventSelect,
            onEventCreate,
            onDraftCreate,
            onEventTypeCreate,
            onOpenLoad,
            onOpenDriver,
            onOpenTruck,
            onOpenTrailer,
            readOnly,
          }),
          host,
          `${driverRowKey(driver)}:${x}`,
        );
      })}
    </>
  );
}

// Build the React content for a single worksheet cell, reproducing the old
// custom grid's per-cell markup exactly (now sized to fill the jspreadsheet
// <td> rather than carrying a fixed width).
function renderGroupCell({
  x,
  index,
  isLastRow,
  driver,
  days,
  driverEvents,
  plan,
  totals,
  targets,
  onEventSelect,
  onEventCreate,
  onDraftCreate,
  onEventTypeCreate,
  onOpenLoad,
  onOpenDriver,
  onOpenTruck,
  onOpenTrailer,
  readOnly = false,
}: {
  x: number;
  index: number;
  isLastRow: boolean;
  driver: Driver;
  days: Date[];
  driverEvents: CalendarEvent[];
  plan: RowPlan;
  totals: { revenue: number; miles: number };
  targets: WeekTargets | null;
  onEventSelect: (event: CalendarEvent, position: { x: number; y: number }) => void;
  onEventCreate: (startTime: Date, driverId?: string, position?: { x: number; y: number }) => void;
  onDraftCreate?: (startTime: Date, driverId: string, rate: number, miles: number) => void;
  onEventTypeCreate?: (startTime: Date, driverId: string, eventType: string) => void;
  onOpenLoad?: (loadId: string) => void;
  onOpenDriver?: (driverId: string) => void;
  onOpenTruck?: (truckId: string) => void;
  onOpenTrailer?: (trailerId: string) => void;
  readOnly?: boolean;
}): React.ReactNode {
  const { revenue, miles } = totals;
  const perMile = miles > 0 ? revenue / miles : 0;
  // Null without targets: the Reach / Balance cells then show "—".
  const planReach = targets && revenue - targets.grossTarget;
  const balance = targets && revenue - miles * targets.rpmTarget;

  // Border that draws the gridlines (jspreadsheet's own borders are stripped in
  // CSS): right edge on every column but the last, bottom edge on every row but
  // the last in the group.
  const grid = cn("gb-cell", !isLastRow && "gb-line-b", x !== LAST_COL && "gb-line-r");
  const fill = (className?: string) => cn("flex w-full items-center", className);

  // Index
  if (x === 0) {
    return (
      <div
        className={fill(cn("justify-center text-[var(--gb-muted-fg)]", grid))}
        style={{ height: ROW_H }}
      >
        {index + 1}
      </div>
    );
  }

  // Driver name
  if (x === 1) {
    return (
      // Left-aligned, unlike the numeric columns: names differ in length, and a
      // ragged centred column is hard to scan down.
      <div className={fill(cn("justify-start gap-1.5 pr-2 pl-3", grid))} style={{ height: ROW_H }}>
        <DriverContractIndicator
          contractType={driver.contractType}
          hasActiveContract={driver.hasActiveContract}
          driverUuid={driver.id}
          contractUuid={driver.contractUuid}
        />
        <button
          type="button"
          className={cn(
            "min-w-0 truncate text-left font-semibold uppercase",
            onOpenDriver && "cursor-pointer hover:underline",
          )}
          onClick={() => onOpenDriver?.(driver.id)}
          title={driver.name}
        >
          {driver.name}
        </button>
      </div>
    );
  }

  // Truck # — text only, left-aligned with the name column's insets.
  if (x === 2) {
    return (
      <div className={fill(cn("justify-start px-2", grid))} style={{ height: ROW_H }}>
        {driver.truckNumber && driver.truckNumber !== "N/A" ? (
          <button
            type="button"
            className={cn(
              "inline-flex min-w-0 items-center font-semibold",
              driver.truckId && onOpenTruck && "cursor-pointer hover:underline",
            )}
            onClick={() => driver.truckId && onOpenTruck?.(driver.truckId)}
          >
            <span className="truncate">{driver.truckNumber}</span>
          </button>
        ) : null}
      </div>
    );
  }

  // Trailer # — same as Truck #.
  if (x === 3) {
    return (
      <div className={fill(cn("justify-start px-2", grid))} style={{ height: ROW_H }}>
        {driver.trailerNumber && driver.trailerNumber !== "N/A" ? (
          <button
            type="button"
            className={cn(
              "inline-flex min-w-0 items-center font-semibold",
              driver.trailerId && onOpenTrailer && "cursor-pointer hover:underline",
            )}
            onClick={() => driver.trailerId && onOpenTrailer?.(driver.trailerId)}
          >
            <span className="truncate">{driver.trailerNumber}</span>
          </button>
        ) : null}
      </div>
    );
  }

  // Rate / Load# / Miles labels
  if (x === 4) {
    return (
      <div
        className={cn("flex w-full flex-col text-[10px] font-semibold", grid)}
        style={{ height: ROW_H }}
      >
        <span className="flex items-center justify-center px-1" style={{ height: SUB_ROW_H }}>
          Rate
        </span>
        <span
          className="gb-line-inner flex items-center justify-center px-1"
          style={{ height: SUB_ROW_H }}
        >
          Load #
        </span>
        <span
          className="gb-line-inner flex items-center justify-center px-1"
          style={{ height: SUB_ROW_H }}
        >
          Miles
        </span>
      </div>
    );
  }

  // Day cells
  if (x >= DAY_START && x < DAY_START + days.length) {
    const dayIndex = x - DAY_START;
    const day = days[dayIndex];
    if (!day) return null;
    const cell = resolveCell(driverEvents, dayIndex, days, plan);
    return (
      <div
        className={cn("w-full", grid)}
        style={{ height: ROW_H }}
        data-today={isToday(day) || undefined}
      >
        {cell ? (
          <DayCellContent
            cell={cell}
            /* Report mode keeps the load links inside the bar but drops the
               popover: nothing on such a board may be edited. */
            onEventClick={
              readOnly
                ? undefined
                : (ev, e) => {
                    e.stopPropagation();
                    onEventSelect(ev, { x: e.clientX, y: e.clientY });
                  }
            }
            onOpenLoad={onOpenLoad}
          />
        ) : readOnly ? (
          /* A plain cell, not a `DayCreateCell`: its click opens an add-a-load
             form whose handlers do nothing here, which would swallow whatever
             the user typed into it. */
          <div className="h-full w-full" />
        ) : (
          <DayCreateCell
            time={0}
            className="h-full w-full"
            onClick={(e) => onEventCreate(day, driver.id, { x: e.clientX, y: e.clientY })}
            onCreateDraft={(rate, milesValue) => onDraftCreate?.(day, driver.id, rate, milesValue)}
            onCreateEvent={(eventType) => onEventTypeCreate?.(day, driver.id, eventType)}
          />
        )}
      </div>
    );
  }

  // Gross
  if (x === DAY_START + days.length) {
    return (
      <div
        className={fill(cn("justify-center font-semibold tabular-nums", grid))}
        style={{ height: ROW_H }}
      >
        {fmtMoney(revenue)}
      </div>
    );
  }

  // Plan Reach (signed/tinted)
  if (x === DAY_START + days.length + 1) {
    if (planReach === null) return <NoTargetCell className={grid} />;
    return (
      <div
        className={fill(
          cn("justify-center px-1 font-semibold tabular-nums", signedTint(planReach), grid),
        )}
        style={{ height: ROW_H }}
      >
        {signedMoney(planReach)}
      </div>
    );
  }

  // Total Miles
  if (x === DAY_START + days.length + 2) {
    return (
      <div
        className={fill(cn("justify-center font-semibold tabular-nums", grid))}
        style={{ height: ROW_H }}
      >
        {miles.toLocaleString()}
      </div>
    );
  }

  // Per mile
  if (x === DAY_START + days.length + 3) {
    return (
      <div
        className={fill(cn("justify-center font-semibold tabular-nums", grid))}
        style={{ height: ROW_H }}
      >
        ${perMile.toFixed(2)}
      </div>
    );
  }

  // Total Gross / balance — green above target, red below, as the default
  // calendar paints the same figure (last column → no right border).
  if (balance === null) return <NoTargetCell className={grid} />;
  return (
    <div
      className={fill(
        cn("justify-center px-1 font-semibold tabular-nums", grid, signedFill(balance)),
      )}
      style={{ height: ROW_H }}
    >
      {signedMoney(balance)}
    </div>
  );
}

/** A Reach / Balance cell without a target to measure against — "—", the reason on hover. */
function NoTargetCell({ className }: { className: string }) {
  return (
    <div
      className={cn("flex w-full items-center justify-center font-semibold", className)}
      style={{ height: ROW_H }}
      title={NO_TARGETS_HINT}
    >
      <span className="text-label-tertiary">—</span>
    </div>
  );
}

function DayCellContent({
  cell,
  onEventClick,
  onOpenLoad,
}: {
  cell: DayCell;
  /** Absent in report mode — the bar then opens nothing (see `readOnly`). */
  onEventClick?: (event: CalendarEvent, e: React.MouseEvent) => void;
  onOpenLoad?: (loadId: string) => void;
}) {
  const { event, kind } = cell;
  const colorClasses = statusColorClasses(event);
  // The row's company under several selected companies — the week card's chip,
  // sized to the 22px sub-row, pinned to the right edge of the load-number
  // sub-row / the status cell so the centred text does not shift.
  const showCompany = useShowCompanyColumn();
  const companyMark =
    showCompany && event.company ? (
      <CompanyBadge
        company={event.company}
        compact
        className="absolute top-1/2 right-1 size-[18px] -translate-y-1/2 rounded-md"
      />
    ) : null;

  if (kind === "load") {
    // A delivered day is written out, not filled: rate over load number over
    // miles on the plain cell, each figure on its own sub-row — the sheet's
    // layout. A draft is the one exception and keeps the sheet's yellow, so an
    // unconfirmed day never reads as a booked one.
    const isDraft = event.objectType === "draft";
    return (
      <div className={cn("relative h-full w-full", isDraft && colorClasses)}>
        {/* Notes were only ever on `EventItem`, which this view does not use —
            so a note could be added on the default calendar and not here. The
            trigger sits above the cell's own click target, which opens the
            event; `EventNotesPopover` stops propagation itself. */}
        <EventNotesPopover event={event} triggerClassName={SHEET_NOTE_TRIGGER_CLASS} />
        <button
          type="button"
          // 13px against the sheet's 12px: the three figures are what the board
          // is read for, and at the base size they were the smallest text on it.
          className="flex h-full w-full flex-col text-center text-[13px]"
          onClick={onEventClick ? (e) => onEventClick(event, e) : undefined}
        >
          {/* Three sub-rows divided by the same hairline the Rate / Load # / Miles
            label column draws, so a figure sits on the line of its own label.
            A merged day — ENROUTE, or a status block — stays one undivided cell
            below, which is what tells the two apart at a glance. */}
          <span
            className="flex items-center justify-center truncate px-1 font-semibold tabular-nums"
            style={{ height: SUB_ROW_H }}
          >
            {event.revenue ? fmtMoney(event.revenue) : ""}
          </span>
          <span
            className="gb-line-inner relative flex items-center justify-center truncate px-1 font-medium"
            style={{ height: SUB_ROW_H }}
          >
            <AssignmentSnapshotMark snapshot={event.assignmentSnapshot} className="mr-0.5" />
            {event.objectType === "load" && event.loadUuid && onOpenLoad ? (
              <span
                role="link"
                tabIndex={0}
                className="cursor-pointer truncate underline"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenLoad(event.loadUuid!);
                }}
              >
                {stripRateSuffix(event.title)}
              </span>
            ) : (
              <span className="truncate">{stripRateSuffix(event.title)}</span>
            )}
            {companyMark}
          </span>
          <span
            className="gb-line-inner flex items-center justify-center truncate px-1 tabular-nums"
            style={{ height: SUB_ROW_H }}
          >
            {event.miles ? event.miles.toLocaleString() : ""}
          </span>
        </button>
      </div>
    );
  }

  // enroute (intermediate route days) and status (event-type) — centered colored label.
  // ENROUTE cells are always a solid dark blue, regardless of the event's own color.
  const label = kind === "enroute" ? "ENROUTE" : (event.title || "").toUpperCase();
  const labelColor = kind === "enroute" ? ENROUTE_BLUE : colorClasses;
  return (
    <div className={cn("relative h-full w-full", labelColor)}>
      <EventNotesPopover event={event} triggerClassName={SHEET_NOTE_TRIGGER_CLASS} />
      <button
        type="button"
        className="relative flex h-full w-full items-center justify-center px-1 text-center tracking-wide"
        onClick={onEventClick ? (e) => onEventClick(event, e) : undefined}
      >
        <AssignmentSnapshotMark snapshot={event.assignmentSnapshot} className="mr-0.5" />
        <span className="truncate">{label}</span>
        {companyMark}
      </button>
    </div>
  );
}
