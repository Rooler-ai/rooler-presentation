"use client";

import * as React from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { ManagerCell } from "@/entities/team";
import {
  COMPANY_COLUMN_ID,
  CellCopyButton,
  cellActionsOverlayBase,
  companyColumn,
} from "@/shared/ui";
import { CellUpdateFlash } from "@/shared/ui/data-grid-table";

import type { Dispatch } from "../../model/dispatch";
import { cellUpdateSignals } from "../../model/update-signal";
import { NOTE_META_KEY } from "../../model/driver-meta";
import { buildStatusRank, DEFAULT_STATUS_ORDER, rankOfStatus } from "../../model/status-order";
import { getStatusCellFill, StatusSelect } from "../status-select";
import { LoadNumberCell } from "./load-number-cell";
import { DriversCell } from "./drivers-cell";
import { TruckCell } from "./truck-cell";
import { TrailerCell } from "./trailer-cell";
import { AppointmentCell } from "./appointment-cell";
import { OriginDeliveryCell } from "./origin-delivery-cell";
import { DriverMetaNoteCell } from "./driver-meta-note-cell";
import { UpdateCell } from "./update-cell";
import { LateEtaBadge } from "./late-eta-badge";
import { ReservedLoadsCell } from "./reserved-loads-cell";
import { RouteDeviationBadge } from "./route-deviation-badge";
import { WeekHeader } from "./week-header";
import {
  WEEK_DAY_WIDTH,
  WEEK_PANE_WIDTH_VAR,
  WeekScroller,
  type WeekPaneResize,
  type WeekScrollSync,
} from "./week-scroller";
import {
  buildLiveBoardIntegrationRail,
  type LiveBoardIntegrationRailColumn,
} from "./integration-rail";
import type { ColumnActions, WeekEventsCell } from "./types";

export type {
  ColumnActions,
  DispatchChatCell,
  DispatchChatCellProps,
  EmailForLoad,
  TelegramUnreadForEntityIds,
  WeekEventsCell,
  WeekEventsCellProps,
} from "./types";

export type {
  LiveBoardIntegrationCellProps,
  LiveBoardIntegrationRailColumn,
} from "./integration-rail";
export {
  buildLiveBoardIntegrationRail,
  DEFAULT_LIVE_BOARD_INTEGRATION_RAIL,
  LIVE_BOARD_INTEGRATION_COL_WIDTH,
} from "./integration-rail";

/** Опции `getColumns`: сюда передают расширенный рейл интеграций с app/widgets. */
export type LiveBoardGetColumnsOptions = {
  integrationRail?: LiveBoardIntegrationRailColumn[];
  /**
   * The user's status order (Table Settings → "Status order"): the Status
   * column sorts by it rather than alphabetically, so a click on the header
   * agrees with the board's default row order. Default = legacy priority.
   */
  statusOrder?: readonly string[];
  /**
   * The Merged Board (Live Board + Calendar, Figma 5057:91722): the board's
   * days, the injected cell that draws a row's events across them and the
   * scroll that moves its days in every row as one. Given, the columns are
   * the Merged Board's (`MERGED_BOARD_COLUMNS`, then the week pane); omitted,
   * the Live Board's own. The pane's width (a share of the board) is set by
   * the host on the built column, so a resize keeps every renderer.
   */
  week?: {
    days: Date[];
    cell: WeekEventsCell;
    sync: WeekScrollSync;
    /** Handed to the header's scroller, which reports the pane's real width. */
    paneRef?: (node: HTMLDivElement | null) => void;
    /** The pane's left edge drags to resize it (see `WeekScroller`). */
    resize?: WeekPaneResize;
  };
  /** The Merged Board has no ETA column — the Truck cell carries the late marker. */
  lateEtaOnTruck?: boolean;
  /**
   * Adds the Company column after Drivers (on both boards) — pass
   * `useShowCompanyColumn()`, so it shows only while the selection spans
   * several companies. A pool driver's row reads "Unassigned".
   */
  showCompany?: boolean;
};

/**
 * The Merged Board's columns, in this order (Figma 5057:91722, the manager's
 * list) — and only these: the Live Board's other columns aren't on it at all,
 * not even in Table Settings → Columns.
 */
const MERGED_BOARD_COLUMNS: readonly string[] = [
  "loadNumber",
  "drivers",
  // Only present under several companies (`showCompany`).
  COMPANY_COLUMN_ID,
  "dispatcherName",
  "driversPhone",
  "truckNumber",
  "trailerNumber",
  "status",
  "appointment",
  "originDelivery",
];

/**
 * The shared Company column on the board's rows. The sheet portals the live
 * badge in too, so a pool row reads "Unassigned" there rather than a blank
 * cell (the accessor — what the sheet copies and sorts — is the bare name).
 */
const liveBoardCompanyColumn: ColumnDef<Dispatch> = {
  ...companyColumn<Dispatch>((row) => row.company),
  meta: { spreadsheetCell: true },
};

export const getColumns = (
  actions: ColumnActions,
  options?: LiveBoardGetColumnsOptions,
): ColumnDef<Dispatch>[] => {
  const statusRank = buildStatusRank(options?.statusOrder ?? DEFAULT_STATUS_ORDER);
  const week = options?.week;
  const WeekCell = week?.cell;
  const columns: ColumnDef<Dispatch>[] = [
    {
      id: "loadNumber",
      accessorKey: "loadNumber",
      header: "Load Number",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.loadNumber(row.original)}>
          <LoadNumberCell row={row} actions={actions} />
        </CellUpdateFlash>
      ),
      size: 160,
      // FRONTEND-124: spreadsheet mode portals the live cell in, so the number
      // is a link to the load's page there too (instead of dead sheet text) —
      // the load's details are edited on that page, not inline in the sheet.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.loadNumber,
        spreadsheetCell: true,
      },
    },
    {
      id: "drivers",
      accessorKey: "drivers",
      header: "Drivers",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.drivers(row.original)}>
          <DriversCell row={row} actions={actions} />
        </CellUpdateFlash>
      ),
      size: 280,
      // FRONTEND-126: spreadsheet mode portals the live cell in, so each
      // driver's name is its own link there too — not dead sheet text.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.drivers,
        spreadsheetCell: true,
      },
    },
    ...(options?.showCompany ? [liveBoardCompanyColumn] : []),
    {
      id: "driversPhone",
      accessorKey: "driversPhone",
      header: "Phone Number",
      cell: ({ row }) => {
        const phone = row.getValue("driversPhone") as string;
        if (!phone) return null;
        const handleCopyPhone = (e: React.MouseEvent) => {
          e.stopPropagation();
          void actions.onCopyText(phone, "Phone number");
        };
        return (
          <CellUpdateFlash signal={cellUpdateSignals.driversPhone(row.original)}>
            <div className="group/cell relative flex w-full items-center pr-2">
              <span className="text-sm">{phone}</span>
              <div className={cellActionsOverlayBase}>
                <CellCopyButton onCopy={handleCopyPhone} ariaLabel="Copy phone number" />
              </div>
            </div>
          </CellUpdateFlash>
        );
      },
      size: 200,
      meta: { spreadsheetUpdateSignal: cellUpdateSignals.driversPhone },
    },
    {
      id: "dispatcherName",
      accessorKey: "dispatcherName",
      header: "Dispatcher",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.dispatcherName(row.original)}>
          <ManagerCell
            dispatcherName={row.original.dispatcherName}
            dispatcherUuid={row.original.dispatcherUuid}
            team={row.original.managingTeam}
          />
        </CellUpdateFlash>
      ),
      size: 200,
      meta: { spreadsheetUpdateSignal: cellUpdateSignals.dispatcherName },
    },
    {
      id: "truckNumber",
      accessorKey: "truckNumber",
      header: "Truck Number",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.truckNumber(row.original)}>
          <TruckCell row={row} actions={actions} showLateEta={options?.lateEtaOnTruck} />
        </CellUpdateFlash>
      ),
      size: 140,
      // Sheet mode portals the live cell in, so the motion indicator, location
      // pin and deviation badge show there too (and the number stays a link,
      // like Load Number). Copy is unaffected: the sheet copies the
      // `getCellText` data projection — the bare number — never the cell's DOM.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.truckNumber,
        spreadsheetCell: true,
      },
    },
    {
      id: "trailerNumber",
      accessorKey: "trailerNumber",
      header: "Trailer Number",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.trailerNumber(row.original)}>
          <TrailerCell row={row} actions={actions} />
        </CellUpdateFlash>
      ),
      size: 140,
      // Same as Truck Number: the live cell keeps the number a link to the
      // trailer's page in sheet mode; copy still takes the bare number.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.trailerNumber,
        spreadsheetCell: true,
      },
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.status(row.original)}>
          <StatusSelect
            status={row.getValue("status") as string}
            driverId={row.original.primaryDriverId}
            loadId={row.original.loadId}
            reservedLoads={row.original.reservedLoads}
            disabled={row.original.pendingStatusChange !== null}
            pending={row.original.pendingStatusChange}
          />
        </CellUpdateFlash>
      ),
      size: 200,
      sortFn: (rowA, rowB) =>
        rankOfStatus(statusRank, rowA.original.status) -
        rankOfStatus(statusRank, rowB.original.status),
      // Spreadsheet mode renders this same select through a portal, so the cell
      // stays a colour-filled dropdown there instead of flat status text. The
      // 200px the grid gives it reads as a stretched colour block on the sheet.
      // FRONTEND-122: the pending-approval badge rides in this cell too — no
      // more dedicated "Approval" column that's empty for most rows.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.status,
        spreadsheetCell: true,
        spreadsheetWidth: 130,
        spreadsheetCellFill: (row) => getStatusCellFill(row.status),
      },
    },
    {
      id: "appointment",
      accessorKey: "appointment",
      header: "Appointment",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.appointment(row.original)}>
          <AppointmentCell row={row} />
        </CellUpdateFlash>
      ),
      size: 180,
      // A no-load row types its appointment here, so the sheet portals the live
      // cell in too — same reason as Origin/Delivery below.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.appointment,
        spreadsheetCell: true,
      },
    },
    {
      id: "originDelivery",
      accessorKey: "originDelivery",
      header: "Origin/Delivery",
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.originDelivery(row.original)}>
          <OriginDeliveryCell row={row} />
        </CellUpdateFlash>
      ),
      size: 200,
      // The dispatcher moves the load's current stop from here, so the sheet
      // portals the live cell in too — the same dropdown, not dead sheet text.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.originDelivery,
        spreadsheetCell: true,
      },
    },
    {
      id: "currentLocation",
      accessorKey: "currentLocation",
      header: "Current Location",
      // FRONTEND-123: the deviation badge lives here, next to the location that
      // is off the line — this cell has no hover CellActions overlay to swallow
      // the badge's tooltip (the Truck cell's does).
      cell: ({ row }) => (
        <div className="flex w-full min-w-0 items-center gap-1.5">
          {row.original.routeDeviation ? <RouteDeviationBadge /> : null}
          <span className="text-sm truncate">{row.getValue("currentLocation")}</span>
        </div>
      ),
      size: 200,
    },
    {
      id: "eta",
      accessorKey: "eta",
      header: "ETA",
      // The late marker is display-only, NOT wired into the update-highlight
      // signals: `on_time` recomputes fleet-wide on every location sync (see
      // update-signal.ts), so it appears/disappears without a flash.
      cell: ({ row }) => {
        const eta = row.getValue("eta") as string;
        return (
          <div className="flex w-full min-w-0 items-center gap-1.5">
            {eta && !row.original.onTime ? <LateEtaBadge /> : null}
            <span className="truncate text-sm font-medium">{eta}</span>
          </div>
        );
      },
      size: 140,
    },
    {
      id: "milesLeft",
      accessorKey: "milesLeft",
      header: "Miles Left",
      cell: ({ row }) => <span className="text-sm">{row.getValue("milesLeft")}</span>,
      size: 120,
    },
    {
      id: "reservedLoads",
      // String projection instead of the raw array: the sheet's copy path
      // (`getCellText`) renders non-primitives as blank, so this is what a
      // copied Reserved cell puts on the clipboard.
      accessorFn: (row) => row.reservedLoads.map((load) => load.loadNumber).join(", "),
      header: "Reserved",
      enableSorting: false,
      cell: ({ row }) => (
        <CellUpdateFlash signal={cellUpdateSignals.reservedLoads(row.original)}>
          <ReservedLoadsCell row={row} actions={actions} />
        </CellUpdateFlash>
      ),
      size: 160,
      minSize: 120,
      // Sheet mode portals the live chips in — the raw column value used to be
      // the array itself, which the sheet projected to an empty cell.
      meta: {
        spreadsheetUpdateSignal: cellUpdateSignals.reservedLoads,
        spreadsheetCell: true,
      },
    },
    {
      id: "note",
      header: "Note",
      enableSorting: false,
      cell: ({ row }) => (
        <DriverMetaNoteCell
          dispatch={row.original}
          metaKey={NOTE_META_KEY}
          placeholder="Add a note"
          ariaLabel="Dispatcher note"
          errorMessage="Failed to save the note"
        />
      ),
      size: 200,
      minSize: 140,
      /* Sheet mode renders a column's plain value unless it is portaled — without
       this the note would show as read-only text there, editable only in grid
       mode. Stored on the driver's `meta`, so there is no load to key an update
       signal off; the cell re-reads the driver on every board refresh. */
      meta: { spreadsheetCell: true },
    },
    {
      id: "update",
      header: "Update",
      enableSorting: false,
      cell: ({ row }) => <UpdateCell row={row} />,
      size: 100,
      minSize: 80,
      // Spreadsheet mode renders the same Send button via a portal (see DataGridSpreadsheet).
      meta: { spreadsheetCell: true },
    },
  ];
  if (!week || !WeekCell) {
    return [...columns, ...buildLiveBoardIntegrationRail(actions, options?.integrationRail)];
  }

  const weekColumn: ColumnDef<Dispatch> = {
    // Table Settings → Columns lists it as "Week" (a flush header goes by its id there).
    id: "week",
    header: () => (
      <WeekScroller days={week.days} sync={week.sync} paneRef={week.paneRef} resize={week.resize}>
        <WeekHeader days={week.days} />
      </WeekScroller>
    ),
    cell: ({ row }) => (
      <WeekScroller days={week.days} sync={week.sync} resize={week.resize}>
        <WeekCell row={row.original} days={week.days} />
      </WeekScroller>
    ),
    // The whole week until the host sizes the pane (`LiveBoardTable`).
    size: week.days.length * WEEK_DAY_WIDTH,
    minSize: week.days.length * WEEK_DAY_WIDTH,
    maxSize: week.days.length * WEEK_DAY_WIDTH,
    enableSorting: false,
    enableResizing: false,
    // The pane IS the Merged Board — it can't be turned off there.
    enableHiding: false,
    meta: {
      /* The pane holds its share of the board on the right while the table's
         columns scroll beneath it (sticky, like the rail), and takes whatever
         width they leave on a wide screen. */
      pinRight: true,
      grow: true,
      // The days draw their own grid edge to edge; cards reach the rules.
      flush: true,
      // Dragging the pane's edge moves this property, not the grid's state.
      widthVar: WEEK_PANE_WIDTH_VAR,
      disableUserPinLeft: true,
      disableColumnReorder: true,
    },
  };
  const mergedColumns = MERGED_BOARD_COLUMNS.flatMap((id) =>
    columns.filter((column) => column.id === id),
  );
  return [...mergedColumns, weekColumn];
};
