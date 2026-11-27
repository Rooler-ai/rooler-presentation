"use client";

import * as React from "react";

import { cn } from "@/shared/lib/cn";
import type { TableDensity } from "@/shared/lib/data-grid-density";

import { useDataGridDensity } from "../data-grid-density-context";
import { useIsDataGridSpreadsheetCell } from "../data-grid-spreadsheet-cell-context";

/**
 * Realtime-update highlights for a DataGridTable: a cell flashes when its
 * value changes under the user (WS patch), and the row grows a short-lived
 * stripe at its left edge so the change is noticeable from across the board.
 *
 * Everything is diff-driven: the consumer passes a `signal` string derived
 * from the fields it wants watched, and a highlight fires only when that
 * string actually changes after mount. Virtualized rows that unmount and
 * remount start clean, so scrolling never fakes a change. The animations are
 * plain CSS (`animate-cell-update-flash` / `animate-row-update-stripe` in
 * globals.css) restarted by keying the overlay on the change count.
 *
 * The table turns the whole feature on/off through `UpdateFlashProvider`
 * (wired to the per-table `updateFlash` setting) — with the provider absent
 * or `false`, both components render children/nothing and stay inert.
 */
const UpdateFlashContext = React.createContext(false);

export const UpdateFlashProvider = UpdateFlashContext.Provider;

/**
 * Whether update highlights are on for this table — for imperative consumers
 * (the spreadsheet body flashes jspreadsheet-owned `<td>`s, no React there).
 */
export const useUpdateFlashEnabled = (): boolean => React.useContext(UpdateFlashContext);

/**
 * `true` while `value` is true and for `trailingMs` after it flips false.
 * The trailing window matters because a query's fresh data and its
 * `isFetching: false` land in the same render — without the hold, the very
 * diff the quiet period exists to absorb would fire on that render.
 */
export function useTrailingTrue(value: boolean, trailingMs: number): boolean {
  const [held, setHeld] = React.useState(value);
  React.useEffect(() => {
    if (value) {
      setHeld(true);
      return;
    }
    const timer = setTimeout(() => setHeld(false), trailingMs);
    return () => clearTimeout(timer);
  }, [value, trailingMs]);
  return held || value;
}

/** How many times `signal` has changed since mount (0 = never). */
const useSignalChangeCount = (signal: string, enabled: boolean): number => {
  const prevRef = React.useRef(signal);
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    if (prevRef.current === signal) return;
    // Track while disabled too (no setState): flipping the toggle ON must not
    // replay every change accumulated while it was OFF.
    prevRef.current = signal;
    if (enabled) setCount((c) => c + 1);
  }, [signal, enabled]);
  return enabled ? count : 0;
};

/**
 * The wrapper sits inside the cell's padding box, so the overlay stretches by
 * exactly the cell's padding (`px-2` + the density's `py-*`) to paint the FULL
 * cell, not just its content area. Cells with `overflow-hidden` would clip a
 * generic bleed anyway, but pinned/sticky cells don't — hence exact values.
 */
const FLASH_INSET_BY_DENSITY: Record<TableDensity, string> = {
  compact: "-inset-x-2 inset-y-0",
  default: "-inset-x-2 -inset-y-2",
  comfortable: "-inset-x-2 -inset-y-3",
};

/**
 * Wraps a cell's content; overlays a brief background flash whenever `signal`
 * changes. Give it the printable value(s) of the cell — not object references —
 * so identity churn from cache rebuilds can't fire it.
 */
export function CellUpdateFlash({
  signal,
  children,
  className,
}: {
  signal: string;
  children: React.ReactNode;
  className?: string;
}) {
  const enabled = React.useContext(UpdateFlashContext);
  const density = useDataGridDensity();
  const isSheetCell = useIsDataGridSpreadsheetCell();
  const changeCount = useSignalChangeCount(signal, enabled);

  // Spreadsheet portal: NO wrapper element. The sheet's CSS anchors
  // `data-sheet-fill-host` / `data-sheet-fill` with `absolute inset-0`
  // against the `<td>` — a positioned wrapper in between hijacks that anchor
  // and, being a %-height box inside a table cell, collapses to 0 (an
  // unclickable status cell). The flash span anchors to the same `<td>`
  // (made `position: relative` in spreadsheet.css).
  if (isSheetCell) {
    return (
      <>
        {children}
        {changeCount > 0 ? (
          <span
            key={changeCount}
            aria-hidden
            className="pointer-events-none absolute inset-0 animate-cell-update-flash"
          />
        ) : null}
      </>
    );
  }

  return (
    <div className={cn("relative flex h-full w-full min-w-0 items-center", className)}>
      {children}
      {changeCount > 0 ? (
        <span
          // Remounting on every change restarts the CSS animation.
          key={changeCount}
          aria-hidden
          className={cn(
            "pointer-events-none absolute animate-cell-update-flash",
            FLASH_INSET_BY_DENSITY[density],
          )}
        />
      ) : null}
    </div>
  );
}

/**
 * A left-edge stripe for `renderRowOverlay`: shows for a few seconds whenever
 * the row-level `signal` changes. The hosting row is already `relative`
 * (DataGridRow adds it when an overlay is present).
 */
export function RowUpdateStripe({ signal }: { signal: string }) {
  const enabled = React.useContext(UpdateFlashContext);
  const changeCount = useSignalChangeCount(signal, enabled);
  if (changeCount === 0) return null;
  return (
    // Two layers: the outer overlay spans the full (wider-than-viewport) row;
    // the inner bar is `sticky left-0`, so it pins to the scrollport's left
    // edge like the checkbox column does and stays visible when the table is
    // scrolled horizontally. z-30: that select column is sticky at z-20 with
    // its own background — anything lower is buried under it.
    <span key={changeCount} aria-hidden className="pointer-events-none absolute inset-0 z-30">
      <span className="sticky left-0 block h-full w-[3px] bg-primary animate-row-update-stripe" />
    </span>
  );
}
