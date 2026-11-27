"use client";

/**
 * Spreadsheet rendering for {@link DataGridTable} backed by `@jspreadsheet-ce/react`.
 *
 * Used only when the table opts in (`enableSpreadsheet`) and the user flips the
 * "Spreadsheet" switch in Table Settings. It reuses the live TanStack table —
 * same datasource, search/filter result and column visibility/order — and
 * projects the currently visible leaf columns (minus the selection column) into
 * a read-only sheet. Lazy-loaded so the jspreadsheet bundle + CSS stay out of
 * the main chunk until the mode is enabled.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { flexRender } from "@tanstack/react-table";
import type { Cell, Column, Row, Table as TanstackTable, RowData } from "../table-features";
import { jspreadsheet } from "@jspreadsheet-ce/react";

import "jspreadsheet-ce/dist/jspreadsheet.css";
/* The themes stylesheet re-paints the sheet through CSS variables
   (--content_background, --header_color, …) whose defaults match the base
   palette — importing it costs light mode nothing and lets `spreadsheet.css`
   re-tint the whole sheet for dark mode by redefining the variables. */
import "jspreadsheet-ce/dist/jspreadsheet.themes.css";
import "jsuites/dist/jsuites.css";

import "./spreadsheet.css";

import { reportError } from "@/shared/lib";
import { buildGroupedEntries, getCellText, groupedEntryKey } from "./row-grouping";
import { planRowMoves } from "./sheet-row-moves";
import {
  SPREADSHEET_COL_WIDTH,
  SPREADSHEET_ROW_HEIGHT,
  SKELETON_BAR_CLASS,
  SKELETON_BAR_WIDTHS,
} from "./spreadsheet-metrics";
import { DataGridSpreadsheetSkeleton } from "./spreadsheet-skeleton";
import { useUpdateFlashEnabled } from "./update-flash";
import { DataGridSpreadsheetCellProvider } from "../data-grid-spreadsheet-cell-context";

/** Reorders applied as `moveRow` calls; beyond this a full `setData` wins —
 *  every move runs jspreadsheet's whole-table reference re-stamp. */
const MAX_ROW_MOVES = 4;

/** What a row's `render` callback painted last: the row tint and, per column,
 *  a comparable key for its cell fill (`""` when the column paints none). */
interface RowPaint {
  highlighted: boolean;
  fillKeys: string[];
}

/** Turn a camelCase / snake_case column id into a human-readable header. */
const humanizeColumnId = (id: string): string =>
  id
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

const getColumnTitle = <TData extends RowData>(column: Column<TData, unknown>): string => {
  const header = column.columnDef.header;
  return typeof header === "string" && header.trim() ? header : humanizeColumnId(column.id);
};

const getSheetColumns = <TData extends RowData>(table: TanstackTable<TData>) =>
  table.getVisibleLeafColumns().filter((column) => column.id !== "select");

/**
 * Re-derive the table's full column order after a jspreadsheet column drag.
 * `oldPosition`/`newPosition`/`quantity` index into the sheet's visible columns
 * (which mirror {@link getSheetColumns}); we permute only those ids within the
 * slots they occupy in the full order, leaving the selection column and any
 * hidden columns pinned to their positions. Returns `null` when nothing moves.
 */
const reorderColumnsAfterDrag = <TData extends RowData>(
  table: TanstackTable<TData>,
  oldPosition: number,
  newPosition: number,
  quantity: number,
): string[] | null => {
  const sheetIds = getSheetColumns(table).map((column) => column.id);
  const block = sheetIds.slice(oldPosition, oldPosition + quantity);
  if (block.length === 0) return null;
  const reordered = sheetIds.filter(
    (_, index) => index < oldPosition || index >= oldPosition + quantity,
  );
  reordered.splice(newPosition, 0, ...block);
  const sheetIdSet = new Set(sheetIds);
  let cursor = 0;
  return table.store.state.columnOrder.map((id) =>
    sheetIdSet.has(id) ? reordered[cursor++]! : id,
  );
};

/** Right/bottom edge strip (px) jspreadsheet reserves for resize/drag triggers. */
const EDGE_TRIGGER_PX = 6;

/**
 * Widen the column drag handle. jspreadsheet only begins a column drag from the
 * bottom {@link EDGE_TRIGGER_PX}px of a header cell (`columnDrag` checks
 * `height - offsetY < 6`) — a near-invisible grab target. We make the *whole*
 * header cell draggable: a real mousedown anywhere on it (except the right-edge
 * resize strip) is captured before jspreadsheet's `document` listener sees it,
 * then re-dispatched at the bottom strip so the library starts its column drag.
 * The synthetic event (`isTrusted === false`) is ignored here to avoid a loop.
 * Returns a cleanup that detaches the listener.
 */
const widenColumnDragHandle = (container: HTMLElement): (() => void) => {
  const onMouseDown = (event: MouseEvent) => {
    if (!event.isTrusted || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    const headerCell = target?.closest<HTMLElement>("thead td[data-x]");
    if (!headerCell || !container.contains(headerCell)) return;

    const rect = headerCell.getBoundingClientRect();
    // Leave the right-edge strip to jspreadsheet's column resize, and the native
    // bottom strip to its own drag trigger — only the "dead" middle is rerouted.
    if (rect.right - event.clientX < EDGE_TRIGGER_PX) return;
    if (rect.bottom - event.clientY < EDGE_TRIGGER_PX) return;

    event.stopImmediatePropagation();
    event.preventDefault();
    // Aim the synthetic press at the bottom strip (so the drag check passes) while
    // staying clear of the right resize strip (so the resize check does not).
    const clientX = Math.min(event.clientX, rect.right - EDGE_TRIGGER_PX - 2);
    const clientY = rect.bottom - 3;
    headerCell.dispatchEvent(
      new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 1,
        clientX,
        clientY,
        screenX: clientX + window.screenX,
        screenY: clientY + window.screenY,
      }),
    );
  };

  container.addEventListener("mousedown", onMouseDown, true);
  return () => container.removeEventListener("mousedown", onMouseDown, true);
};

/**
 * Columns flagged `meta.spreadsheetCell` render their live TanStack cell (e.g.
 * the Live Board Chat/Email popups) inside the jspreadsheet cell via a React
 * portal — reusing the exact same component instead of a plain-text value.
 */
const isInteractiveColumn = <TData extends RowData>(column: Column<TData, unknown>): boolean =>
  column.columnDef.meta?.spreadsheetCell === true;

/** A jspreadsheet `<td>` tagged by our `render` callback for a portal mount. */
/**
 * The memo boundary around one portaled cell. TanStack re-mints Row/Cell
 * objects on every data pass, but `row.original` keeps its identity for
 * unchanged rows (the mapper's entry-identity cache guarantees that) and the
 * Column instance is stable while the columns option holds — so comparing
 * those two skips the ~570 interactive subtrees for every row a WS patch did
 * not touch. Contexts (density, flash-enabled, sheet-cell) still propagate
 * through a memo bail-out, so Table Settings toggles keep working. Rule for
 * cell authors: a portaled cell may read only `row.original` and its column
 * (incl. the action closures captured by `getColumns` — a new `actions`
 * re-mints the columns, which this compare treats as changed).
 */
/** Marks the skeleton stand-in a portal host shows until its React cell mounts. */
const SHEET_PLACEHOLDER_ATTR = "data-sheet-placeholder";

const SheetPortalCell = React.memo(
  function SheetPortalCell({ cell, host }: { cell: Cell<RowData, unknown>; host: HTMLElement }) {
    // Layout effect, not a passive one: the stand-in leaves in the same commit
    // the real content arrives in, so the two are never on screen together.
    React.useLayoutEffect(() => {
      host.querySelector(`:scope > [${SHEET_PLACEHOLDER_ATTR}]`)?.remove();
    }, [host]);
    return (
      <DataGridSpreadsheetCellProvider>
        {flexRender(cell.column.columnDef.cell, cell.getContext())}
      </DataGridSpreadsheetCellProvider>
    );
  },
  (prev, next) =>
    prev.host === next.host &&
    prev.cell.row.original === next.cell.row.original &&
    prev.cell.column === next.cell.column,
);

/**
 * A portal mount point: the jspreadsheet `<td>` plus WHICH cell belongs there.
 * Deliberately no `Cell` object — hosts live as long as the tbody layout, but
 * cell objects are reminted on every data pass; storing them here forced a
 * setPortals → second full render per WS event (with pass 1 rendering stale
 * cells). The render derives the fresh cell from the current row model.
 */
interface InteractiveCellHost {
  key: string;
  host: HTMLElement;
  colId: string;
  rowId: string;
}

export interface DataGridSpreadsheetProps<TData extends RowData> {
  table: TanstackTable<TData>;
  /** Group consecutive rows by this column's value under a band row (see
   *  {@link buildGroupedEntries}). */
  groupByColumnId?: string;
  /** Same infinite-scroll wiring as the native grid — reuses the table's datasource. */
  fetchNextPage?: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  scrollFetchThresholdPx?: number;
  /**
   * Same signal as the native grid's row highlight (e.g. a route-deviation
   * warning) — only truthiness matters here, since jspreadsheet owns the row's
   * DOM and can't take an arbitrary class string per cell without risking a
   * clash with its own styling. A non-empty return toggles a fixed highlight
   * class on every cell of that row except the band strip.
   */
  getRowClassName?: (row: TData) => string | undefined;
  /** Sheet-wide word wrap (rows grow to fit) — Table Settings, persisted per table. */
  wordWrap?: boolean;
  /** Sheet-wide horizontal text alignment — Table Settings, persisted per table. */
  align?: "left" | "center" | "right";
  /**
   * Render every cell in capitals — Table Settings, persisted per table. A CSS
   * transform, not a data change: `text-transform` inherits, so one rule on the
   * container reaches jspreadsheet's own plain text cells AND the React content
   * inside portals, and the values the copy handler reads stay as they are.
   */
  uppercase?: boolean;
}

export function DataGridSpreadsheet<TData extends RowData>({
  table,
  groupByColumnId,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  scrollFetchThresholdPx = 360,
  getRowClassName,
  wordWrap = false,
  // Left, not jspreadsheet's own "center": the native grid and the React
  // content inside portal cells are left-aligned, so left is the only default
  // that reads consistent across plain and portal columns.
  align = "left",
  uppercase = false,
}: DataGridSpreadsheetProps<TData>) {
  const sheetColumns = getSheetColumns(table);
  const columnSignature = sheetColumns.map((column) => column.id).join("|");
  const rows = table.getRowModel().rows;

  /* Band rows are ordinary sheet lines styled as a strip (`jss-group-row`),
     never merged cells: jspreadsheet asks "This action will destroy any existing
     merged cells. Are you sure?" through a native `confirm()` whenever a column
     drag crosses a merge, and a full-width band crosses every one of them. CSS
     drops the internal borders instead, so the strip still reads as one band. */
  const entries = React.useMemo(
    () => buildGroupedEntries(rows, groupByColumnId),
    [rows, groupByColumnId],
  );

  // jspreadsheet calls the per-column `render` outside React's render pass, so
  // it reads the layout through a ref rather than a captured closure.
  const entriesRef = React.useRef(entries);
  entriesRef.current = entries;
  const getRowClassNameRef = React.useRef(getRowClassName);
  getRowClassNameRef.current = getRowClassName;

  const columns = React.useMemo(
    () =>
      getSheetColumns(table).map((column) => {
        const interactive = isInteractiveColumn(column);
        const fillOf = column.columnDef.meta?.spreadsheetCellFill;
        return {
          title: getColumnTitle(column),
          // A column may ask for its own sheet width (`meta.spreadsheetWidth`);
          // otherwise interactive cells keep their grid width and the rest take
          // the uniform sheet column.
          width:
            column.columnDef.meta?.spreadsheetWidth ??
            (interactive ? column.getSize() : SPREADSHEET_COL_WIDTH),
          // Runs for every cell on build and on each `setData` (page append),
          // so both the band styling and the portal tags track the latest DOM.
          render: (cell: HTMLTableCellElement, _value: unknown, x: number, y: number) => {
            const isBand = entriesRef.current[y]?.kind === "group";
            cell.classList.toggle("jss-group-row", isBand);
            if (isBand) {
              // A band carries only its label (in the first column); nothing on
              // it is interactive, so any portal tag or cell fill from a previous
              // layout goes.
              cell.classList.remove("jss-react-cell");
              cell.removeAttribute("data-react-cell");
              cell.style.backgroundColor = "";
              cell.style.color = "";
              return;
            }
            // Row highlight (e.g. route deviation): a plain class, not
            // `!important`, so a colour-filled cell's own inline paint below
            // still wins — this only tints the cells that have none.
            const rowEntry = entriesRef.current[y];
            const highlighted =
              rowEntry?.kind === "row" &&
              Boolean(getRowClassNameRef.current?.(rowEntry.row.original));
            cell.classList.toggle("jss-row-highlight", highlighted);
            // A column may paint its cell in the row's own colour (status).
            if (fillOf) {
              const fill = rowEntry?.kind === "row" ? fillOf(rowEntry.row.original) : undefined;
              cell.style.backgroundColor = fill?.background ?? "";
              cell.style.color = fill?.color ?? "";
            }
            if (!interactive) return;
            // Tag the cell so the portal effect below mounts the live React cell.
            // Until it does, the cell shows a skeleton bar instead of sitting
            // blank: the sheet is not virtualized, so a full board mounts every
            // portal cell in one pass after the text columns have already
            // painted. Same bar as the whole-sheet skeleton, so loading reads as
            // one state; `SheetPortalCell` removes it in the commit that brings
            // the real cell in.
            cell.textContent = "";
            const standIn = document.createElement("span");
            standIn.setAttribute(SHEET_PLACEHOLDER_ATTR, "");
            standIn.setAttribute("aria-hidden", "true");
            standIn.className = `block ${SKELETON_BAR_CLASS} ${
              SKELETON_BAR_WIDTHS[(x + y) % SKELETON_BAR_WIDTHS.length]
            }`;
            cell.appendChild(standIn);
            cell.classList.add("jss-react-cell");
            cell.setAttribute("data-react-cell", "");
            cell.setAttribute("data-col-id", column.id);
            cell.setAttribute("data-y", String(y));
          },
        };
      }),
    // `columnSignature` tracks visibility/order changes (table ref stays stable).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, columnSignature],
  );

  /* Per-row cache for the text projection, keyed by `row.original` identity —
     stable for unchanged rows thanks to the mapper's entry cache. Reusing the
     SAME array also makes the update effect's `prevRow === nextRow` shortcut
     actually fire, so a one-row patch projects one row, not the board. Keyed
     by `original`, NOT `row.id`: ids survive data changes, identities don't. */
  const textRowCacheRef = React.useRef(
    new WeakMap<object, { signature: string; texts: string[] }>(),
  );
  const data = React.useMemo(
    () => {
      const cols = getSheetColumns(table);
      const cache = textRowCacheRef.current;
      return entries.map((entry) => {
        if (entry.kind === "group") {
          return cols.map((_column, index) => (index === 0 ? entry.label : ""));
        }
        const original = entry.row.original as object;
        const hit = cache.get(original);
        if (hit && hit.signature === columnSignature) return hit.texts;
        const texts = cols.map((column) => getCellText(entry.row, column.id));
        cache.set(original, { signature: columnSignature, texts });
        return texts;
      });
    },
    // `columnSignature` tracks visibility/order changes (table ref stays stable).
    [table, columnSignature, entries],
  );

  const containerRef = React.useRef<HTMLDivElement>(null);
  const instanceRef = React.useRef<ReturnType<typeof jspreadsheet> | null>(null);

  // Build/rebuild the sheet when the column structure changes. `data` is read
  // from the latest closure here; row-only updates are handled by the effect
  // below so they don't tear the instance down (keeps scroll position).
  const dataRef = React.useRef(data);
  dataRef.current = data;

  // A failed build is re-thrown from render — an effect cannot reach a
  // boundary — so the host's `data-grid-spreadsheet` boundary offers the
  // native grid instead of leaving an empty container behind (F067).
  const [buildError, setBuildError] = React.useState<Error | null>(null);
  if (buildError) throw buildError;

  /**
   * Plain-text TSV of a cell range, built from the sheet's own data array —
   * never from the DOM. Interactive (portal) cells render live React
   * components inside their `<td>`, so jspreadsheet's native copy — which
   * serializes `element.innerHTML` — would put button markup on the clipboard.
   * The data array holds the `getCellText` projection for every column,
   * including the interactive ones.
   */
  const plainTextFromRange = React.useCallback(
    (range: readonly [number, number, number, number]): string => {
      const x1 = Math.min(range[0], range[2]);
      const y1 = Math.min(range[1], range[3]);
      const x2 = Math.max(range[0], range[2]);
      const y2 = Math.max(range[1], range[3]);
      const lines: string[] = [];
      for (let y = y1; y <= y2; y++) {
        const row = dataRef.current[y] ?? [];
        const cells: string[] = [];
        for (let x = x1; x <= x2; x++) {
          // Tabs/newlines inside a value would corrupt the TSV shape.
          cells.push(String(row[x] ?? "").replace(/[\t\r\n]+/g, " "));
        }
        lines.push(cells.join("\t"));
      }
      return lines.join("\r\n");
    },
    [],
  );

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const buildSheet = () =>
      jspreadsheet(container, {
        // Hide the worksheet tab bar ("Sheet1", …) — single read-only sheet.
        tabs: false,
        toolbar: false,
        about: false,
        // Persist a column drag back into the TanStack table (same path as the
        // native grid's DnD): writes the new order through `onColumnOrderChange`,
        // which normalizes for pinning and saves it. The resulting `columnSignature`
        // change rebuilds the sheet from the table's order, so headers and
        // appended-page data stay aligned after a reorder.
        onmovecolumn: (_instance, oldPosition, newPosition, quantity) => {
          const next = reorderColumnsAfterDrag(table, oldPosition, newPosition, quantity);
          if (next) table.setColumnOrder(next);
        },
        // Covers the sheet's own copy paths (context menu, its Ctrl+C when it
        // fires): the string jspreadsheet is about to put on the clipboard is
        // replaced with the data-only TSV — see `plainTextFromRange`.
        oncopy: (_instance, selectedRange) => plainTextFromRange(selectedRange),
        worksheets: [
          {
            // Top-level COPY: jspreadsheet keeps `options.data` by reference
            // and splices it in place on moveRow — handing it our memoized
            // array would silently permute the diff baseline in paintedRef.
            data: [...dataRef.current],
            columns,
            editable: false,
            columnDrag: true,
            tableOverflow: true,
            defaultRowHeight: SPREADSHEET_ROW_HEIGHT,
            // Sheet-wide Table Settings (Google Sheets-like): wrapped rows
            // grow past defaultRowHeight (it acts as a minimum in table
            // layout); alignment is the jspreadsheet per-cell default.
            wordWrap,
            defaultColAlign: align,
            minDimensions: [Math.max(columns.length, 1), 0],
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
        tags: { surface: "spreadsheet" },
        extra: { columnCount: columns.length, rowCount: dataRef.current.length },
      });
      // jspreadsheet may have left a half-built <table> behind.
      container.innerHTML = "";
      setBuildError(error);
      return;
    }

    // Make the whole header cell a drag handle (jspreadsheet's native one is a
    // 6px strip). Attached after build so the header DOM exists; detached below.
    const detachDragHandle = widenColumnDragHandle(container);

    return () => {
      detachDragHandle();
      try {
        jspreadsheet.destroy(container as Parameters<typeof jspreadsheet.destroy>[0], true);
      } catch {
        // instance already gone
      }
      // `jspreadsheet.destroy(container)` is a no-op for us: the factory marks an
      // inner element (not our `container`) as the spreadsheet root, so destroy's
      // guard skips DOM removal and the old <table> survives. Without clearing it
      // here, React StrictMode's mount→cleanup→mount (and any rebuild) stacks a
      // second sheet — i.e. a second header row. Empty the container ourselves.
      container.innerHTML = "";
      instanceRef.current = null;
    };
    // `table` is a stable ref (read live inside `onmovecolumn`); `columns` drives
    // rebuilds; `plainTextFromRange` is a stable callback. `wordWrap`/`align`
    // are worksheet-level options, so changing them rebuilds the sheet too.
  }, [columns, table, plainTextFromRange, wordWrap, align]);

  // Guaranteed default copy hotkey. jspreadsheet's own Ctrl/Cmd+C handling does
  // not fire reliably in our embedding (the factory roots itself on an inner
  // element, so its document-level keyboard wiring misses the sheet), so the
  // hotkey is served here from the worksheet's tracked selection — through the
  // same data-only TSV as `oncopy`. Capture phase, so a competing library
  // handler never runs twice.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "c" || !(event.metaKey || event.ctrlKey)) return;
      if (event.altKey || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      // A copy inside a real editing surface (a dialog input over the board,
      // the sheet's hidden clipboard textarea) is not ours to hijack.
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      // A native text selection anywhere on the page wins over cell selection.
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim()) return;
      const sc = instanceRef.current?.[0]?.selectedCell as
        | ReadonlyArray<number | string>
        | undefined;
      if (!sc || sc.length < 4) return;
      const range = [Number(sc[0]), Number(sc[1]), Number(sc[2]), Number(sc[3])] as const;
      if (range.some((n) => Number.isNaN(n))) return;
      event.preventDefault();
      event.stopPropagation();
      // A denied clipboard permission just leaves the clipboard untouched —
      // nothing useful to report from a background hotkey.
      void navigator.clipboard?.writeText(plainTextFromRange(range)).catch(() => undefined);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [plainTextFromRange]);

  /* Data updates, three tiers by cost. (1) Values only changed: repaint the
     changed plain cells via `setValueFromCoords`. (2) The row SET is intact
     but the ORDER moved (a status resort shifting one row — the routine
     reorder): relocate the existing `<tr>`s with `moveRow` — the portal
     content travels inside the moved node and jspreadsheet re-stamps every
     td's data-x/data-y itself — then value-diff against the PERMUTED
     previous matrix. (3) Membership/columns changed or the shuffle is big:
     full `setData` (tbody teardown, portals re-collect via layoutKey).
     Interactive (portal) cells are never written — React owns their DOM, and
     jspreadsheet's cell redraw would wipe the portal's nodes out from under
     it; copy stays correct because `plainTextFromRange` reads
     `dataRef.current`, not the sheet. */
  // The column set is part of the key: after a column change the per-index
  // diff below would compare cells of different columns.
  const layoutKey = React.useMemo(
    () => `${columnSignature}\n${entries.map(groupedEntryKey).join("\n")}`,
    [columnSignature, entries],
  );
  const paintedRef = React.useRef<{ layoutKey: string; data: string[][] } | null>(null);
  /** Last applied render-callback paint per row id — see the sync below. */
  const rowPaintRef = React.useRef(new Map<string, RowPaint>());
  React.useEffect(() => {
    const worksheet = instanceRef.current?.[0];
    if (!worksheet) return;
    const prev = paintedRef.current;
    paintedRef.current = { layoutKey, data };

    let full = !prev;
    let prevData = prev?.data ?? [];
    if (prev && prev.layoutKey !== layoutKey) {
      const [prevSignature, ...prevKeys] = prev.layoutKey.split("\n");
      const [nextSignature, ...nextKeys] = layoutKey.split("\n");
      const plan =
        prevSignature === nextSignature ? planRowMoves(prevKeys, nextKeys, MAX_ROW_MOVES) : null;
      if (!plan) {
        full = true;
      } else {
        // ignoreHistory: a programmatic reorder must not feed the sheet's
        // undo stack — Ctrl+Z replaying a server-ordained order would corrupt
        // the board (setData resets history wholesale; moves do not).
        const ws = worksheet as unknown as { ignoreHistory?: boolean };
        const hadIgnoreHistory = ws.ignoreHistory ?? false;
        ws.ignoreHistory = true;
        try {
          for (const [from, to] of plan.ops) worksheet.moveRow(from, to);
        } finally {
          ws.ignoreHistory = hadIgnoreHistory;
        }
        // The painted matrix is y-indexed — line it up with the new order, or
        // the diff below would write row A's values into row B.
        prevData = plan.sourceIndexByNewIndex.map((oldY) => prev.data[oldY] ?? []);
      }
    }

    if (full) {
      // Top-level COPY — jspreadsheet keeps `options.data` by reference and
      // splices it in place on moveRow; handing it the array stored in
      // paintedRef would permute the next pass's diff baseline under us.
      worksheet.setData([...data]);
    } else {
      const interactive = getSheetColumns(table).map(isInteractiveColumn);
      for (let y = 0; y < data.length; y++) {
        const prevRow = prevData[y] ?? [];
        const nextRow = data[y] ?? [];
        if (prevRow === nextRow) continue;
        for (let x = 0; x < nextRow.length; x++) {
          if (prevRow[x] === nextRow[x] || interactive[x]) continue;
          worksheet.setValueFromCoords(x, y, nextRow[x] ?? "", true);
        }
      }
    }

    /* Paint parity for everything the column `render` callback draws — the
       route-deviation row tint and a column's own cell fill (the status
       colour). That callback only runs on build/`setData`, and the targeted
       paths deliberately skip interactive columns, so a status change
       repainted nothing: the portal cell re-rendered its label while the
       `<td>` kept the old colour. Both are synced here from the last applied
       value, which also makes the full path a no-op (setData just painted
       exactly this). */
    const container = containerRef.current;
    const fills = getSheetColumns(table).map(
      (column) => column.columnDef.meta?.spreadsheetCellFill,
    );
    const hasFillColumn = fills.some(Boolean);
    const prevPaint = rowPaintRef.current;
    const nextPaint = new Map<string, RowPaint>();
    entries.forEach((entry, y) => {
      if (entry.kind !== "row") return;
      const original = entry.row.original;
      const highlighted = Boolean(getRowClassNameRef.current?.(original));
      const fillKeys = hasFillColumn
        ? fills.map((fillOf) => {
            const fill = fillOf?.(original);
            return fill ? `${fill.background}|${fill.color}` : "";
          })
        : [];
      nextPaint.set(entry.row.id, { highlighted, fillKeys });

      const before = prevPaint.get(entry.row.id);
      // No baseline (first pass / freshly added row) means the render
      // callback has just painted it — nothing to correct.
      if (!before || !container) return;

      if (before.highlighted !== highlighted) {
        container
          .querySelectorAll<HTMLElement>(`td[data-x][data-y="${y}"]`)
          .forEach((td) => td.classList.toggle("jss-row-highlight", highlighted));
      }

      fillKeys.forEach((key, x) => {
        if (before.fillKeys[x] === key) return;
        const td = container.querySelector<HTMLElement>(`td[data-x="${x}"][data-y="${y}"]`);
        if (!td) return;
        const fill = fills[x]?.(original);
        td.style.backgroundColor = fill?.background ?? "";
        td.style.color = fill?.color ?? "";
      });
    });
    rowPaintRef.current = nextPaint;
    // `table` is a stable ref (the column set rides `layoutKey` via a rebuild).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, layoutKey]);

  /* ── Realtime update highlights (Table Settings → Highlight updates) ──────
     The native grid gets these through `CellUpdateFlash` / `RowUpdateStripe`;
     on the sheet neither works — `setData` recreates every `<td>`, so even a
     portal cell's flash component remounts with a fresh signal counter. So
     the sheet flashes imperatively: each data pass diffs the SAME curated
     per-column signals the grid watches (`meta.spreadsheetUpdateSignal`), by
     row identity, and animates the changed `<td>`s with the grid's keyframes.
     Signals — never the raw cell text: the backend recomputes ETA/location
     fleet-wide on every location sync, and a text diff lit the whole board a
     few times a minute (and froze the tab under the reflow storm). Declared
     after the `setData` effect, so jspreadsheet has already redrawn the
     cells the classes land on. */
  const updateFlashEnabled = useUpdateFlashEnabled();
  const flashSnapshotRef = React.useRef<{
    signature: string;
    rows: Map<string, (string | null)[]>;
  }>({ signature: columnSignature, rows: new Map() });
  const flashTimersRef = React.useRef<ReturnType<typeof setTimeout>[]>([]);
  React.useEffect(() => {
    const timers = flashTimersRef.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  /* Same per-row identity cache as the text projection: an unchanged
     `row.original` reuses its signal array, so the diff below is a single
     reference compare per untouched row instead of 10 signal calls. */
  const signalRowCacheRef = React.useRef(
    new WeakMap<object, { signature: string; values: (string | null)[] }>(),
  );
  React.useEffect(() => {
    const container = containerRef.current;
    const signals = getSheetColumns(table).map(
      (column) => column.columnDef.meta?.spreadsheetUpdateSignal ?? null,
    );
    const signalCache = signalRowCacheRef.current;
    const prev = flashSnapshotRef.current;
    const next = new Map<string, (string | null)[]>();
    entries.forEach((entry) => {
      if (entry.kind !== "row") return;
      const original = entry.row.original as object;
      const hit = signalCache.get(original);
      if (hit && hit.signature === columnSignature) {
        next.set(entry.row.id, hit.values);
        return;
      }
      const values = signals.map((signal) => (signal ? signal(entry.row.original) : null));
      signalCache.set(original, { signature: columnSignature, values });
      next.set(entry.row.id, values);
    });
    flashSnapshotRef.current = { signature: columnSignature, rows: next };
    // The first pass and a column reorder/visibility change reset the
    // snapshot silently — flashing there would announce non-updates. Tracking
    // continues while the toggle is off, so flipping it ON replays nothing.
    if (!container || !updateFlashEnabled || prev.rows.size === 0) return;
    if (prev.signature !== columnSignature) return;

    const restart = (el: HTMLElement, cls: string, ms: number) => {
      el.classList.remove(cls);
      // Forced reflow restarts the CSS animation on back-to-back changes.
      void el.offsetWidth;
      el.classList.add(cls);
      flashTimersRef.current.push(setTimeout(() => el.classList.remove(cls), ms));
    };

    const interactive = getSheetColumns(table).map(isInteractiveColumn);
    entries.forEach((entry, y) => {
      if (entry.kind !== "row") return;
      const before = prev.rows.get(entry.row.id);
      if (!before) return; // freshly appended row, not an update
      const after = next.get(entry.row.id) ?? [];
      // Identity fast path: an unchanged row reuses its cached signal array.
      if (before === after) return;
      let rowChanged = false;
      after.forEach((value, x) => {
        if (value === null || before[x] === value) return;
        rowChanged = true;
        // Portal cells flash through their own CellUpdateFlash — their hosts
        // survive the targeted data path now, so the component keeps its
        // signal counter and fires; a td-level flash on top would stack.
        if (interactive[x]) return;
        const td = container.querySelector<HTMLElement>(`td[data-x="${x}"][data-y="${y}"]`);
        if (td) restart(td, "jss-cell-update-flash", 1_700);
      });
      if (rowChanged) {
        // The stripe rides the FIRST DATA cell's left edge — right after the
        // row-number column. Not the number cell itself: it is sticky, and
        // re-positioning it would break that.
        const firstCell = container.querySelector<HTMLElement>(`td[data-x="0"][data-y="${y}"]`);
        if (firstCell) restart(firstCell, "jss-row-update-stripe", 15_100);
      }
    });
    // `table` is a stable ref; `entries` carries the fresh rows each pass.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, columnSignature, updateFlashEnabled]);

  // Interactive columns (chat/email): after the sheet builds and after every
  // `setData`, collect the `<td>` cells our `render` callback tagged and mount
  // the live TanStack cell into each via a portal. Declared after the build and
  // `setData` effects so the DOM is already tagged when this runs. `setData`
  // recreates every cell, so re-collecting here keeps hosts pointing at live DOM.
  const hasInteractiveColumns = React.useMemo(
    () => getSheetColumns(table).some(isInteractiveColumn),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, columnSignature],
  );
  const [portalHosts, setPortalHosts] = React.useState<InteractiveCellHost[]>([]);
  /* FIRST PAINT. The sheet is not virtualized: once the hosts are collected, React
     mounts every portal cell of the board in one blocking pass, and until that
     pass commits the text columns are already readable while the React columns
     are not — the board used to "fill in" in two steps. So the whole-table
     skeleton (the same one the grid shows while the rows load) stays over the
     sheet until the first set of cells has committed: loading reads as ONE state
     that ends when the board is fully usable. Only for the first mount of this
     sheet (page load, switching into this mode) — a later full `setData` keeps the
     board on screen and the per-cell skeleton bars cover the gap instead. */
  const [cellsReady, setCellsReady] = React.useState(false);
  const hostsCollectedRef = React.useRef(false);
  React.useLayoutEffect(() => {
    // Runs in the commit that rendered `portalHosts` — i.e. right after the
    // cells mounted (or after an empty collect: no interactive columns, no rows).
    if (hostsCollectedRef.current) setCellsReady(true);
  }, [portalHosts]);

  React.useEffect(() => {
    const container = containerRef.current;
    hostsCollectedRef.current = true;
    if (!container || !hasInteractiveColumns) {
      setPortalHosts([]);
      return;
    }
    const hosts = container.querySelectorAll<HTMLElement>("td[data-react-cell]");
    const next: InteractiveCellHost[] = [];
    hosts.forEach((host) => {
      const colId = host.getAttribute("data-col-id");
      const y = Number(host.getAttribute("data-y"));
      if (!colId || Number.isNaN(y)) return;
      // `y` indexes the sheet's lines, which include the group bands.
      const entry = entries[y];
      if (entry?.kind !== "row") return;
      next.push({ key: `${colId}:${entry.row.id}`, host, colId, rowId: entry.row.id });
    });
    setPortalHosts(next);
    // Keyed on the LAYOUT, not the data: host `<td>`s only change when the
    // tbody is rebuilt — a full `setData` (layoutKey change, ordered before
    // this effect) or a worksheet rebuild (`wordWrap`/`align`/columns via the
    // build effect). A value-only WS patch keeps the hosts, so this effect —
    // and the extra render pass its setState used to force — no longer runs
    // per event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, hasInteractiveColumns, wordWrap, align]);

  // Fresh cells for the portals, re-derived each render — the row model is
  // already recomputed by then, so portal content updates in the SAME render
  // pass as the rest of the sheet instead of one setPortals-render later.
  const rowsById = React.useMemo(() => {
    const map = new Map<string, Row<TData>>();
    for (const row of rows) map.set(row.id, row);
    return map;
  }, [rows]);

  // Infinite scroll: jspreadsheet adds its overflow to our container, so the
  // container *is* the scroll element. Same threshold logic as the native grid —
  // reaching the bottom calls `fetchNextPage`, and the next page flows back in
  // through the `setData` effect above (no separate loading path).
  const handleScroll = React.useCallback(() => {
    const el = containerRef.current;
    if (!el || !fetchNextPage || !hasNextPage || isFetchingNextPage) return;
    const threshold = Math.max(scrollFetchThresholdPx, el.clientHeight * 1.5);
    if (el.scrollHeight - el.scrollTop - el.clientHeight < threshold) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, scrollFetchThresholdPx]);

  return (
    // Positioned frame for the first-paint skeleton; same flex slot the sheet
    // container used to take on its own.
    <div className="relative flex min-h-0 w-full flex-1 flex-col">
      <div
        className={
          // `jss-word-wrap` lifts the nowrap/truncate clipping in
          // spreadsheet.css — jspreadsheet's own `wordWrap` option only
          // affects its plain text cells, not the React content in portals.
          wordWrap
            ? "data-grid-spreadsheet jss-word-wrap min-h-0 w-full flex-1 overflow-auto"
            : "data-grid-spreadsheet min-h-0 w-full flex-1 overflow-auto"
        }
        // Alignment for portal cells rides on CSS (spreadsheet.css) — the
        // worksheet's `defaultColAlign` only reaches plain text cells.
        data-sheet-align={align}
        // Same reason: jspreadsheet has no uppercase option, and an inherited
        // `text-transform` is the one thing that reaches both cell kinds.
        data-sheet-uppercase={uppercase ? "" : undefined}
        ref={containerRef}
        onScroll={handleScroll}
      />
      {/* Portals mount into jspreadsheet-owned <td>s, so they add no DOM to the
          container itself — they live as siblings to keep React off the sheet. */}
      {portalHosts.map(({ key, host, colId, rowId }) => {
        const row = rowsById.get(rowId);
        // A row can vanish from the model one render before the hosts
        // re-collect (`layoutKey` effect) — skip, the td is about to go.
        if (!row) return null;
        const cell = row.getAllCells().find((c) => c.column.id === colId);
        if (!cell) return null;
        return createPortal(
          <SheetPortalCell cell={cell as Cell<RowData, unknown>} host={host} />,
          host,
          key,
        );
      })}
      {cellsReady ? null : (
        <div className="absolute inset-0 z-10 flex flex-col bg-background" aria-hidden="true">
          <DataGridSpreadsheetSkeleton table={table} />
        </div>
      )}
    </div>
  );
}
