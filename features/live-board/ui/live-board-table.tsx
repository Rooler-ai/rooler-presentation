"use client";

import type { ExportQuery } from "@/shared/api/generated/models";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import React, { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ListTree, Plus } from "lucide-react";

import { isToday } from "date-fns";

import { cn } from "@/shared/lib/cn";
import { useSyncedScrollX } from "@/shared/hooks";
import { useTableLayoutStore } from "@/shared/stores";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { TableViewToggle } from "@/shared/ui/table-view-toggle";
import { DataGridTable, RowUpdateStripe } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilter,
  activeFieldCount,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { useGetAttributesByDriverId } from "@/entities/telegram-attribute";

import { getColumns } from "./columns";
import {
  DEFAULT_LIVE_BOARD_INTEGRATION_RAIL,
  LIVE_BOARD_INTEGRATION_COL_WIDTH,
} from "./columns/integration-rail";
import { WEEK_DAY_WIDTH, WEEK_PANE_WIDTH_VAR, weekContentWidth } from "./columns/week-scroller";
import { PendingStatusRowOverlay } from "./pending-status";
import { StatusOrderSettings } from "./status-order-settings";
import {
  LIVE_BOARD_FILTER_CONFIG,
  LIVE_BOARD_FILTER_OPTIONS,
  rulesToLiveBoardFilterParams,
} from "../model/filter-config";
import { LIVE_BOARD_DEFAULT_LIMIT } from "../model/page-size";
import { useInfiniteLiveBoardQuery } from "../hooks/use-live-board-query";
import { useBoardWeek } from "../hooks/use-board-week";
import { MERGED_BOARD_LEFTOVERS_RESET, hasMergedBoardLeftovers } from "../model/layout-leftovers";
import { useEmailGrants } from "../hooks/use-email-grants";
import { useHasReceivedEmailAttributes } from "../hooks/use-has-received-email-attributes";
import { useLiveBoardStatusOrder } from "../hooks/use-live-board-status-order";
import { sortDispatchesByStatusOrder } from "../lib/sort-dispatches-by-status-order";
import type { Dispatch } from "../model/dispatch";
import { rowUpdateSignal } from "../model/update-signal";
import { useLiveBoardRealtime } from "../realtime";
import { usePreferenceScope } from "@/entities/user";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type {
  DispatchChatCell,
  EmailForLoad,
  TelegramUnreadForEntityIds,
  WeekEventsCell,
} from "./columns/types";
import type { LiveBoardIntegrationRailColumn } from "./columns/integration-rail";
import {
  ScrollbarX,
  toolbarIconButtonClass,
  useScopedRouter,
  useShowCompanyColumn,
  type TableSettingsPage,
} from "@/shared/ui";

/** The grid's `tableId` — also the key of its persisted settings (`rooler-table-settings`). */
const LIVE_BOARD_TABLE_ID = "live-board-table-main";
/**
 * The Merged Board's grid (Live Board + Calendar): a layout of its own — its
 * column set, order and widths differ from the plain board's, and neither
 * should rearrange the other. The switch itself lives on the plain board's
 * settings (`mergedBoard`), so both grids' menus flip the same one.
 */
const MERGED_BOARD_TABLE_ID = "live-board-merged-table";

/** A row's height while the week column shows: one 70px track of event cards (Figma 5057:91722). */
const WEEK_ROW_HEIGHT = 70;
/** The week pane's share of the board — the table's columns get the rest (Figma 5057:91722). */
const WEEK_PANE_SHARE = 0.3;
/** Never narrower than two days, whatever the screen — or however it is dragged. */
const WEEK_PANE_MIN = 2 * WEEK_DAY_WIDTH;
/** The table's columns keep at least this much (checkboxes, Load, part of Drivers) when the pane is dragged wide. */
const TABLE_MIN = 480;
/** Board width is tracked in steps: every change rebuilds the columns. */
const BOARD_WIDTH_STEP = 20;

/**
 * A resize has to hold still this long before its width is reported. A sidebar
 * or chat panel sliding open changes the board's width on every frame for
 * ~200–500ms; reporting each one re-rendered the whole grid per frame, which is
 * what made those toggles stutter on this page.
 */
const WIDTH_SETTLE_MS = 120;

/**
 * Calls `onWidth` with the element's width now, and again once it has changed
 * and settled (`WIDTH_SETTLE_MS`) — the last width of a resize, never the
 * frames in between.
 */
function useWidthRef(onWidth: (width: number) => void) {
  const observer = useRef<ResizeObserver | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  return useCallback(
    (node: HTMLElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      clearTimeout(settle.current);
      if (!node) return;
      // Measured in the commit, so the first paint already has the real width.
      onWidth(node.getBoundingClientRect().width);
      observer.current = new ResizeObserver(([entry]) => {
        if (!entry) return;
        const { width } = entry.contentRect;
        clearTimeout(settle.current);
        settle.current = setTimeout(() => onWidth(width), WIDTH_SETTLE_MS);
      });
      observer.current.observe(node);
    },
    [onWidth],
  );
}

export interface LiveBoardTableProps {
  onOpenTruck?: (truckId: string) => void;
  onOpenTrailer?: (trailerId: string) => void;
  onOpenLoad?: (loadId: string) => void;
  limit?: number;
  /**
   * Injected email shell (e.g. `EmailComponent` from `@/features/email`) so
   * `features/live-board` does not import another feature.
   */
  emailForLoad: EmailForLoad;
  /**
   * Injected unread dot for chat column (e.g. widget using telegram dialogs store).
   */
  telegramUnreadForEntityIds: TelegramUnreadForEntityIds;
  /**
   * Injected chat cell (e.g. widget composing `@/features/telegram` ChatComponent).
   */
  dispatchChatCell: DispatchChatCell;
  /**
   * Injected week cell (a widget composing `@/features/calendar`): the row's
   * gross-board items for the week as calendar cards — the Merged Board's
   * week pane. Without it there is no Merged Board (nor its switch).
   */
  weekEventsCell?: WeekEventsCell;
  /**
   * Переопределить правый блок интеграций (порядок = слева направо, последняя — у края).
   * По умолчанию Chat + Email из `DEFAULT_LIVE_BOARD_INTEGRATION_RAIL`.
   */
  integrationRail?: LiveBoardIntegrationRailColumn[];
  /**
   * Обёртка тулбара таблицы (задаётся в `app/`: виджеты нельзя импортировать из feature).
   */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /**
   * Callback to trigger the export flow from the page level (avoiding feature circular dependencies).
   */
  /**
   * Export the checked rows — the rows' driver uuids (the board is keyed by the
   * primary driver, and `row_uuids` on `live_board` means selected drivers),
   * never the board query. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: a non-querykit list, so its filter params go as
   * `query.params`; `rowCount` is their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  /**
   * Whether the export option should be disabled (e.g. because it's not supported yet).
   */
  isExportDisabled?: boolean;
}

export function LiveBoardTable({
  onOpenTruck = (truckId: string) => {
    void truckId;
  },
  onOpenTrailer = (trailerId: string) => {
    void trailerId;
  },
  onOpenLoad = (loadId: string) => {
    void loadId;
  },
  limit = LIVE_BOARD_DEFAULT_LIMIT,
  emailForLoad,
  telegramUnreadForEntityIds,
  dispatchChatCell,
  weekEventsCell,
  integrationRail,
  renderToolbar,
  onExport,
  onExportAll,
  isExportDisabled = false,
}: LiveBoardTableProps) {
  const router = useScopedRouter();
  const canCreateLoad = useCan(PERMISSIONS.LOAD_CREATE);
  /* The Email rail column opens the load's mailbox (`/email/...`, `email:read`);
     without the permission the rail carries Chat only. */
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  const visibleRail = useMemo(() => {
    const rail = integrationRail ?? DEFAULT_LIVE_BOARD_INTEGRATION_RAIL;
    return canReadEmail ? rail : rail.filter((col) => col.id !== "email");
  }, [integrationRail, canReadEmail]);

  /* "Merged Board" (Table Settings, under Spreadsheet / Highlight updates):
     the Live Board and the gross-board calendar in one view (Figma
     5057:91722) — its own column set, a week pane on the right, the week's
     data from `/live-board/calendar`. Off, the board is the plain Live Board,
     unchanged. It needs the injected week cell (the calendar's permission). */
  const mergedBoardOn = useTableLayoutStore((s) =>
    Boolean(s.tables[LIVE_BOARD_TABLE_ID]?.mergedBoard),
  );
  /* The spreadsheet view and the Merged Board exclude each other — switching
     one on switches the other off — and the sheet is always the plain board's,
     its columns untouched. So the flag lives on the plain board whichever grid
     shows the switch. */
  const spreadsheetActive = useTableLayoutStore((s) =>
    Boolean(s.tables[LIVE_BOARD_TABLE_ID]?.spreadsheet),
  );
  const mergedBoard = Boolean(weekEventsCell) && mergedBoardOn && !spreadsheetActive;
  const tableId = mergedBoard ? MERGED_BOARD_TABLE_ID : LIVE_BOARD_TABLE_ID;

  /* "Group by dispatcher" — the grid folds the rows under one collapsible
     "Name (n)" header per dispatcher, the way the board is read outside the
     app. Kept with the table's other settings, so it survives a reload.
     Spreadsheet mode always groups (see `spreadsheetGroupByColumnId`), so
     the toggle reads as on and can't be changed there. */
  const groupedByDispatcher = useTableLayoutStore((s) => Boolean(s.tables[tableId]?.grouped));
  const setTableConfig = useTableLayoutStore((s) => s.setTableConfig);

  /* Earlier builds of the Merged Board ran under this board's settings and
     could leave columns hidden with no way back (see
     `hasMergedBoardLeftovers`) — found on a visit, that layout is cleared, so
     everyone who ran them gets the plain board back as it was. Remove once
     those builds are out of every browser. */
  const railIds = useMemo(
    () => (integrationRail ?? DEFAULT_LIVE_BOARD_INTEGRATION_RAIL).map((col) => col.id),
    [integrationRail],
  );
  React.useEffect(() => {
    const stored = useTableLayoutStore.getState().tables[LIVE_BOARD_TABLE_ID];
    if (stored && hasMergedBoardLeftovers(stored, railIds)) {
      setTableConfig(LIVE_BOARD_TABLE_ID, MERGED_BOARD_LEFTOVERS_RESET);
    }
  }, [railIds, setTableConfig]);
  const spreadsheetControl = useMemo(
    () => ({
      enabled: spreadsheetActive,
      onChange: (enabled: boolean) =>
        setTableConfig(LIVE_BOARD_TABLE_ID, {
          spreadsheet: enabled,
          ...(enabled && { mergedBoard: false }),
        }),
    }),
    [spreadsheetActive, setTableConfig],
  );
  // The week pane is the Merged Board itself — always there while it's on.
  const weekShown = mergedBoard;

  /* The week column's days — this week (no week picker yet), rolling over
     while the board stays open. Its bounds go to the endpoint, so cards and
     headers agree. */
  const week = useBoardWeek();

  /* The week pane (Figma 5057:91722): ~30% of the board on the right, its
     days scrolling sideways inside it — header and every row as one — while
     the table's columns keep the rest. It opens on today, so the days ahead
     are the ones in view. */
  const [boardWidth, setBoardWidth] = useState(0);
  const [weekPaneWidth, setWeekPaneWidth] = useState(0);
  const weekSync = useSyncedScrollX(
    Math.max(
      0,
      week.days.findIndex((day) => isToday(day)),
    ) * WEEK_DAY_WIDTH,
  );
  const weekScrollSync = useMemo(
    () => ({ ref: weekSync.stripRef, props: weekSync.stripProps }),
    [weekSync.stripRef, weekSync.stripProps],
  );
  const measureBoard = useWidthRef(
    useCallback(
      (width: number) => setBoardWidth(Math.round(width / BOARD_WIDTH_STEP) * BOARD_WIDTH_STEP),
      [],
    ),
  );
  const syncWeekScroll = weekSync.containerRef;
  const boardEl = useRef<HTMLDivElement | null>(null);
  const boardRef = useCallback(
    (node: HTMLDivElement | null) => {
      boardEl.current = node;
      syncWeekScroll(node);
      // Only the week pane is sized from the board's width. The plain board
      // doesn't watch it at all — a sidebar or chat toggle would re-render
      // every row for a number nothing reads. Switching the Merged Board on
      // changes this callback, so React re-attaches it and the width is
      // measured in that same commit.
      measureBoard(mergedBoard ? node : null);
    },
    [syncWeekScroll, measureBoard, mergedBoard],
  );
  // The pane's real width (it takes more than its share on a wide screen),
  // for the pending card, which must stop short of it.
  // Not while the edge is dragged — that would re-render the board every
  // frame; the drag measures once when it ends.
  const paneDragging = useRef(false);
  const measureWeekPane = useWidthRef(
    useCallback((width: number) => {
      if (!paneDragging.current) setWeekPaneWidth(Math.round(width));
    }, []),
  );
  // The header's week scroller is also what the pane's own scrollbar drives
  // (the rows follow it — see `useSyncedScrollX`).
  const [weekHeaderScroller, setWeekHeaderScroller] = useState<HTMLDivElement | null>(null);
  const weekHeaderEl = useRef<HTMLDivElement | null>(null);
  const weekPaneRef = useCallback(
    (node: HTMLDivElement | null) => {
      weekHeaderEl.current = node;
      measureWeekPane(node);
      setWeekHeaderScroller(node);
    },
    [measureWeekPane],
  );
  // Never more than the whole week and its totals — past that the share
  // would only stretch the days.
  const weekShare = Math.min(
    weekContentWidth(week.days),
    Math.max(WEEK_PANE_MIN, Math.round(boardWidth * WEEK_PANE_SHARE)),
  );

  const [gridScroller, setGridScroller] = useState<HTMLDivElement | null>(null);
  // The body's vertical scrollbar takes width at its right edge, beside the
  // pinned columns — the bars' row leaves the same room.
  const [gridGutter, setGridGutter] = useState(0);
  React.useEffect(() => {
    if (!gridScroller) return;
    const measure = () => setGridGutter(gridScroller.offsetWidth - gridScroller.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(gridScroller);
    return () => observer.disconnect();
  }, [gridScroller]);

  /* The split between the table and the week pane can be dragged: the pane
     opens at its share, then its left edge (a line down the whole board)
     moves either way — down to two days at the narrowest, never leaving the
     table less than `TABLE_MIN`. A double-click on the edge puts it back. The
     size lasts for the visit. */
  const [paneOverride, setPaneOverride] = useState<number | null>(null);
  const [paneResizing, setPaneResizing] = useState(false);
  const paneMax = Math.max(WEEK_PANE_MIN, boardWidth - gridGutter - TABLE_MIN);
  const paneWidth = Math.min(paneMax, Math.max(WEEK_PANE_MIN, paneOverride ?? weekShare));
  const paneDrag = useRef({ width: paneWidth, max: paneMax });
  React.useEffect(() => {
    paneDrag.current = { width: paneWidth, max: paneMax };
  });
  /* The drag never touches React until it ends: each frame moves the pane's
     CSS width (`WEEK_PANE_WIDTH_VAR`, which its grid track follows) and the
     pane's scrollbar, and the browser re-lays the board out. Re-rendering the
     grid per pointer move — every row's week, every card — is what made the
     drag stutter. The release commits the width to state once. */
  const weekBarEl = useRef<HTMLDivElement | null>(null);
  const startPaneResize = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const { width: startWidth, max } = paneDrag.current;
    let width = startWidth;
    let frame = 0;
    const bodyCursor = document.body.style.cursor;
    document.body.style.cursor = "col-resize";
    paneDragging.current = true;
    setPaneResizing(true);
    const paint = () => {
      frame = 0;
      boardEl.current?.style.setProperty(WEEK_PANE_WIDTH_VAR, `${width}px`);
      if (weekBarEl.current) weekBarEl.current.style.width = `${width}px`;
    };
    // Dragging left widens the pane (its left edge is what moves).
    const move = (moveEvent: PointerEvent) => {
      width = Math.min(max, Math.max(WEEK_PANE_MIN, startWidth + startX - moveEvent.clientX));
      frame ||= requestAnimationFrame(paint);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (frame) cancelAnimationFrame(frame);
      paint();
      document.body.style.cursor = bodyCursor;
      paneDragging.current = false;
      setPaneOverride(width);
      setPaneResizing(false);
      // The pane's real width (it can exceed `width` on a wide screen), once.
      const header = weekHeaderEl.current;
      if (header) setWeekPaneWidth(Math.round(header.getBoundingClientRect().width));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }, []);
  const resetPane = useCallback(() => setPaneOverride(null), []);
  const paneResize = useMemo(
    () => ({ onStart: startPaneResize, onReset: resetPane }),
    [startPaneResize, resetPane],
  );
  // FRONTEND-127: URL-synced filter rules (shareable links, survive refresh)
  // rendered by the same QueryFilterPanel the querykit tables use — but mapped
  // onto GET /live-board's discrete array params (see filter-config.ts).
  // `rememberAs`: the board is the one table people leave and come back to all
  // day (Calendar ↔ Live board), and a plain link from the sidebar carries no
  // filters — so the last set is remembered per user+company and restored on a
  // filter-less visit. A shared link still wins; clearing still clears.
  const preferenceScope = usePreferenceScope();
  const { rules, setRules } = useUrlFilterRules("filters", {
    rememberAs: preferenceScope && `${LIVE_BOARD_TABLE_ID}:${preferenceScope}`,
  });
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const filterParams = useMemo(() => rulesToLiveBoardFilterParams(rules), [rules]);
  /* Export backend registers only `dispatcher_uuid` (op `eq`) as a filterable
     field for `live_board` (GET /exports/tables), so a single selected
     dispatcher is all a filtered export can honour — the other panel filters
     cannot reach the export job until the backend registers them. */
  const exportFilters = useMemo(() => {
    const dispatchers = filterParams.dispatcher_uuid;
    return Array.isArray(dispatchers) && dispatchers.length === 1
      ? { dispatcher_uuid: dispatchers[0] }
      : {};
  }, [filterParams]);

  /* Export sends the board's own list params (minus paging) so the file holds
     exactly the rows on screen. The live board is not a querykit list:
     everything goes in `params` under GET /live-board's names, never
     `filters/sort/search`. Empty params are dropped. */
  const exportQuery = useMemo<ExportQuery>(() => {
    const params: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(filterParams)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value) && value.length === 0) continue;
      params[key] = value;
    }
    return { params };
  }, [filterParams]);

  // Realtime bridge: WS events → TanStack cache patches (REFACTOR_PLAN 2.17).
  useLiveBoardRealtime();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteLiveBoardQuery({
    limit,
    ...filterParams,
    // The Merged Board asks for its week — and so gets the rows' events.
    ...(mergedBoard && { start_date: week.startDate, end_date: week.endDate }),
  });

  const getAttributesByDriver = useGetAttributesByDriverId();
  const hasReceivedEmailAttributes = useHasReceivedEmailAttributes();
  const emailGrants = useEmailGrants();

  const actions = useMemo(
    () => ({
      onOpenTruck,
      onOpenTrailer,
      onOpenLoad,
      onCopyText: async (text: string, title: string) => {
        try {
          await navigator.clipboard.writeText(text);
          toast.success(`${title} copied`);
        } catch {
          showErrorToast("Could not copy to clipboard");
        }
      },
      getAttributesByDriver,
      hasReceivedEmailAttributes,
      emailGrants,
      emailForLoad,
      telegramUnreadForEntityIds,
      dispatchChatCell,
    }),
    [
      onOpenTruck,
      onOpenTrailer,
      onOpenLoad,
      getAttributesByDriver,
      hasReceivedEmailAttributes,
      emailGrants,
      emailForLoad,
      telegramUnreadForEntityIds,
      dispatchChatCell,
    ],
  );

  /* "Status order" (Table Settings): the row order while no column is sorted
     and the Status column's own sort, rearranged per user + company. */
  const statusOrder = useLiveBoardStatusOrder();
  const sortByStatusOrder = useCallback(
    (dispatches: Dispatch[]) => sortDispatchesByStatusOrder(dispatches, statusOrder.order),
    [statusOrder.order],
  );
  const settingsPages = useMemo<TableSettingsPage[]>(
    () => [
      {
        id: "status-order",
        label: "Status order",
        content: <StatusOrderSettings {...statusOrder} />,
      },
    ],
    [statusOrder],
  );

  // The Merged Board has no ETA column, so the Truck cell carries the late marker.
  const lateEtaOnTruck = mergedBoard;
  /* The Company column follows the header picker: `?company=` changes by a
     shallow replace (no remount), so the flag is a memo dependency. */
  const showCompany = useShowCompanyColumn();
  const baseColumns = useMemo(
    () =>
      getColumns(actions, {
        integrationRail: visibleRail,
        statusOrder: statusOrder.order,
        week:
          mergedBoard && weekEventsCell
            ? {
                days: week.days,
                cell: weekEventsCell,
                sync: weekScrollSync,
                paneRef: weekPaneRef,
                resize: paneResize,
              }
            : undefined,
        lateEtaOnTruck,
        showCompany,
      }),
    [
      actions,
      visibleRail,
      statusOrder.order,
      mergedBoard,
      weekEventsCell,
      week.days,
      weekScrollSync,
      weekPaneRef,
      paneResize,
      lateEtaOnTruck,
      showCompany,
    ],
  );
  /* The pane's width follows the board's. Only the week's def is re-made for
     it — spread, so its `cell` / `header` keep their identity: flexRender
     treats a new function as a new component, and rebuilding the columns
     would remount every cell on a resize (an open editor or popover lost). */
  const columns = useMemo(
    () =>
      mergedBoard
        ? baseColumns.map((column) =>
            column.id === "week"
              ? { ...column, size: paneWidth, minSize: paneWidth, maxSize: paneWidth }
              : column,
          )
        : baseColumns,
    [baseColumns, mergedBoard, paneWidth],
  );

  // FRONTEND-122: the pending-status card anchors to the right, just before
  // the pinned columns — the Chat/Email rail, or on the Merged Board (which
  // has no rail) the week pane — sum their widths instead of hardcoding one.
  const integrationRailWidth = useMemo(
    () =>
      mergedBoard
        ? 0
        : visibleRail.reduce(
            (sum, col) => sum + (col.width ?? LIVE_BOARD_INTEGRATION_COL_WIDTH),
            0,
          ),
    [visibleRail, mergedBoard],
  );
  const pinnedRightWidth = integrationRailWidth + (weekShown ? weekPaneWidth || paneWidth : 0);

  /* Two independent sideways scrollbars under the board: one under the
     table's columns, one under the week pane (a mouse has no sideways wheel,
     and one bar for both moved only the table). Drawn bars (`ScrollbarX`),
     shown while the pointer is over the board, so a mouse can find and drag
     them. The grid body hides its own bar for it (the Merged Board is never
     the sheet). */
  const splitScrollbars = weekShown;

  const rows = useMemo(() => data?.dispatches ?? [], [data?.dispatches]);

  /* Design-refresh `bar` toolbar (Figma 114:9735): the right-hand cluster holds
     the group toggle, export, table settings, then the primary action; the
     filter button leads the left cluster with the quick filters. The old
     dispatcher-only dropdown is gone: dispatcher is one of the panel's seven
     fields now. */
  const groupToggleOn = groupedByDispatcher || spreadsheetActive;
  const toolbarEnd = (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Group by dispatcher"
        aria-pressed={groupToggleOn}
        title={
          spreadsheetActive
            ? "The spreadsheet view is always grouped by dispatcher"
            : "Group by dispatcher"
        }
        disabled={spreadsheetActive}
        className={cn("cursor-pointer", toolbarIconButtonClass, groupToggleOn && "bg-accent")}
        onClick={() => setTableConfig(tableId, { grouped: !groupedByDispatcher })}
      >
        <ListTree size={16} />
      </Button>
    </>
  );

  /* The three highest-traffic dimensions get persistent quick filters on the
     toolbar's left edge, after the filter button. "Dispatcher" is a
     linked pair: its popover has People / Teams tabs, since a rig is run by a
     person XOR a team — and the endpoint ORs the two params, hence `union`.
     They edit the same URL-synced rules as the panel, so a pick here also
     shows up as a chip. */
  const quickFilters = (
    <div className="flex items-center gap-2">
      {/* The filter button leads the left cluster, right before the quick
          filters it shares rules with. */}
      <QueryFilterButton
        config={LIVE_BOARD_FILTER_CONFIG}
        activeCount={activeFieldCount(rules)}
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        className={toolbarIconButtonClass}
      />
      {(["dispatcher.uuid", "driver.uuid", "status"] as const).map((field) => (
        <QueryQuickFilter
          key={field}
          config={LIVE_BOARD_FILTER_CONFIG}
          field={field}
          rules={rules}
          onChange={setRules}
          options={LIVE_BOARD_FILTER_OPTIONS[field]}
          linkedMode="union"
        />
      ))}
    </div>
  );

  const newLoadButton = canCreateLoad ? (
    <Button
      type="button"
      className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
      onClick={() => router.push("/loads/create")}
    >
      <Plus className="mr-1.5 size-4" />
      <span className="hidden sm:inline">New load</span>
      <span className="sm:hidden">New</span>
    </Button>
  ) : null;

  return (
    // `group/board`: hovering anywhere over the board shows its scrollbars.
    <div
      ref={boardRef}
      // `data-week-resizing`: every row's piece of the pane's edge lights up
      // while it is dragged.
      data-week-resizing={paneResizing || undefined}
      className="group/board flex min-h-0 w-full flex-1 flex-col gap-4"
      // The pane's width as its grid track reads it (see `startPaneResize`).
      style={{ [WEEK_PANE_WIDTH_VAR]: `${paneWidth}px` } as React.CSSProperties}
    >
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load live board"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          // A fresh grid per board: the grid seeds parts of its state (column
          // widths) from the stored layout once, on mount.
          key={tableId}
          tableId={tableId}
          // The design-refresh bar toolbar over a gridded table, as on Loads,
          // Claims and Fuel > Transactions.
          toolbarVariant="bar"
          flushToolbar
          compactLayout
          // Rows are as tall as the week strip's cards while it shows.
          estimatedRowHeight={weekShown ? WEEK_ROW_HEIGHT : undefined}
          columns={columns}
          data={rows}
          enableUserColumnPinLeft
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          enableSelection
          renderToolbar={renderToolbar}
          // Rows are keyed by the primary driver's uuid (a load-only row by
          // `load:<uuid>`), so a selection survives a filter change; only the
          // driver ids go out, the flat dispatcher filter does not ride along
          // (it would AND away checked rows of other dispatchers).
          onExport={
            onExport
              ? (selected, filters, selectedRowIds) =>
                  onExport(
                    (selectedRowIds ?? selected.map((row) => row.id)).filter(
                      (id) => !id.includes(":"),
                    ),
                    filters,
                  )
              : undefined
          }
          onExportAll={
            onExportAll
              ? (filters, query, rowCount) =>
                  onExportAll({ ...filters, ...exportFilters }, query, rowCount)
              : undefined
          }
          isExportDisabled={isExportDisabled}
          exportQuery={exportQuery}
          exportRowCount={rules.length > 0 ? (data ? data.pagination.total : null) : undefined}
          exportSelectionViaToolbar
          renderToolbarLeft={() => quickFilters}
          renderToolbarEnd={toolbarEnd}
          renderBeforeBody={
            <QueryFilterPanel
              config={LIVE_BOARD_FILTER_CONFIG}
              linkedMode="union"
              rules={rules}
              onChange={setRules}
              options={LIVE_BOARD_FILTER_OPTIONS}
              open={filtersOpen}
            />
          }
          renderToolbarAfterSettings={newLoadButton}
          settingsPages={settingsPages}
          // "Merged Board", right under Spreadsheet / Highlight updates — only
          // for those who may see the gross board (the week cell is theirs).
          settingsModeToggles={
            weekEventsCell ? (
              <TableViewToggle
                inline
                viewKey={LIVE_BOARD_TABLE_ID}
                flag="mergedBoard"
                exclusiveWith={["spreadsheet"]}
                label="Merged Board"
                id="live-board-merged-board"
                // Still being tried out — and waiting on its endpoint in production.
                // `text-box` trims the line to the capitals, so `items-center`
                // centres "BETA" itself (Geist sits caps high in a 1:1 line);
                // without it, a 2px top pad nudges them down the same 1px.
                badge={
                  <Badge
                    variant="outline"
                    className="h-[18px] border-accent-violet/30 bg-accent-violet/10 px-1.5 text-[10px] leading-none font-semibold tracking-wider text-accent-violet uppercase [text-box:trim-both_cap_alphabetic] not-supports-[text-box:trim-both_cap_alphabetic]:pt-0.5"
                  >
                    Beta
                  </Badge>
                }
              />
            ) : undefined
          }
          sortUnsortedData={sortByStatusOrder}
          // FRONTEND-122: a pending status change floats a card over its row,
          // anchored before the Chat/Email rail, instead of a dedicated
          // "Approval" column. Spreadsheet mode falls back to the Status
          // cell's own badge (see PendingStatusBadge) — jspreadsheet owns row
          // layout there, so a floating row card isn't feasible.
          renderRowOverlay={(row) => (
            <>
              {/* WS update just landed on this row → a fading stripe at its
                  left edge (the cells flash on their own, see getColumns). */}
              <RowUpdateStripe signal={rowUpdateSignal(row)} />
              {row.pendingStatusChange ? (
                <PendingStatusRowOverlay
                  pending={row.pendingStatusChange}
                  offsetRight={pinnedRightWidth}
                />
              ) : null}
            </>
          )}
          // FRONTEND-123: a confirmed off-route truck marks its whole row —
          // grid mode tints the row itself, spreadsheet mode tints every cell
          // (see DataGridSpreadsheet's `getRowClassName`). The Truck cell
          // carries the badge with the tooltip (see RouteDeviationBadge).
          getRowClassName={(row) =>
            row.routeDeviation
              ? // Hover shade included: without it the row base's grey
                // `hover:bg-surface-secondary` would wipe the yellow on
                // mouse-over (`cn` = tailwind-merge, last class wins).
                "bg-amber-50 hover:bg-amber-100/70 dark:bg-amber-950/30 dark:hover:bg-amber-950/45"
              : undefined
          }
          enableSpreadsheet
          spreadsheetControl={spreadsheetControl}
          // Realtime highlights (cell flash + row stripe); "Highlight updates"
          // in Table Settings turns them off. In spreadsheet mode only the
          // portalled live cells flash — jspreadsheet owns the rest of the DOM.
          // `isFetching` mutes them through every refetch/page append, so
          // cache-vs-server reconciliation can't light up untouched rows.
          enableUpdateFlash
          updateFlashQuiet={isFetching}
          // Spreadsheet mode mirrors how the board is kept outside the app:
          // one green band per dispatcher over their drivers' rows.
          spreadsheetGroupByColumnId="dispatcherName"
          // The grid does the same on demand — the toolbar's "Group by
          // dispatcher" toggle folds the rows under collapsible headers.
          groupByColumnId={groupedByDispatcher ? "dispatcherName" : undefined}
          // Folded dispatcher bands are part of "my board", like the filters:
          // a trip to Calendar used to unfold every one of them.
          rememberCollapsedGroupsAs={preferenceScope && `${LIVE_BOARD_TABLE_ID}:${preferenceScope}`}
          scrollContainerRef={setGridScroller}
          externalHorizontalScrollbar={splitScrollbars}
        />
        {splitScrollbars ? (
          <div className="flex shrink-0 pt-1">
            <ScrollbarX
              target={gridScroller}
              className="min-w-0 flex-1 group-hover/board:opacity-100"
            />
            <div ref={weekBarEl} className="shrink-0" style={{ width: weekPaneWidth || paneWidth }}>
              <ScrollbarX target={weekHeaderScroller} className="group-hover/board:opacity-100" />
            </div>
            {/* The rail columns that show, the body's vertical bar and its frame. */}
            <div className="shrink-0" style={{ width: integrationRailWidth + gridGutter + 1 }} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
