"use client";

import {
  useCallback,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";

/** A day's width in the week pane, as the calendar's week view draws it (Figma 5057:94230). */
export const WEEK_DAY_WIDTH = 180;

/**
 * The week pane's width, as a CSS custom property on the board — what the
 * pane's grid track follows (`meta.widthVar`), so dragging its edge moves
 * the property alone, not React.
 */
export const WEEK_PANE_WIDTH_VAR = "--week-pane-w";

/**
 * The week's Totals and Reach / Balance columns, past the days — the
 * calendar's (its `WEEK_TOTALS_COL` / `WEEK_REACH_COL`), scrolled to here
 * rather than pinned.
 */
export const WEEK_TOTALS_COL = 160;
export const WEEK_REACH_COL = 140;

/** The pane's full content width: the days at their width, then the totals. */
export const weekContentWidth = (days: Date[]): number =>
  days.length * WEEK_DAY_WIDTH + WEEK_TOTALS_COL + WEEK_REACH_COL;

/** Ties every week scroller of the board into one horizontal scroll (`useSyncedScrollX`). */
export interface WeekScrollSync {
  ref: (node: HTMLElement | null) => void;
  props: Record<string, string>;
}

/** Dragging the pane's left edge resizes it; a double-click on the edge puts it back. */
export interface WeekPaneResize {
  onStart: (event: ReactPointerEvent<HTMLElement>) => void;
  onReset: () => void;
}

interface WeekScrollerProps {
  days: Date[];
  sync: WeekScrollSync;
  /** The header's scroller reports the pane's real width (see `LiveBoardTable`). */
  paneRef?: Ref<HTMLDivElement>;
  /** Draws the pane's draggable left edge (its piece of it, in a row). */
  resize?: WeekPaneResize;
  children: ReactNode;
}

/**
 * The week pane's viewport, in the header and in every row (Figma 5057:91722):
 * the days keep their 180px and scroll sideways inside the pane — all rows
 * and the header as one — while the table's own columns stay put on the left.
 * Past the days come the week's totals, reached by scrolling too. A pane
 * wider than all of it stretches the days instead. Each scroller hides
 * its bar; the pane's one bar is a `ScrollbarX` under the board, on the
 * header's scroller (the rows follow it).
 */
export function WeekScroller({ days, sync, paneRef, resize, children }: WeekScrollerProps) {
  // Stable, so a re-render doesn't detach and re-attach the scroller.
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      sync.ref(node);
      if (typeof paneRef === "function") paneRef(node);
      else if (paneRef) paneRef.current = node;
    },
    [sync, paneRef],
  );

  return (
    <>
      {resize ? (
        /* Outside the scroller (it would scroll away with the days), on the
           cell's left edge, half over the column before it. Every row draws
           its piece; hovering one lights the whole line (`group/board`), and
           so does a drag (`data-week-resizing`). */
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize the week"
          title="Drag to resize · double-click to reset"
          data-week-resize=""
          onPointerDown={resize.onStart}
          onDoubleClick={resize.onReset}
          className="absolute inset-y-0 left-0 z-30 w-2 -translate-x-1/2 cursor-col-resize touch-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-primary/40 group-has-[[data-week-resize]:hover]/board:after:bg-primary/40 group-data-[week-resizing]/board:after:bg-primary/70"
        />
      ) : null}
      <div
        ref={setRefs}
        {...sync.props}
        // `contain: inline-size`: the week's full width must not count as the
        // pane's own — the grid sizes to its content (`min-w-max`), and the
        // pane's `1fr` track would grow to all seven days and cover the board.
        // The pane keeps its share; the days scroll inside it.
        // `overscroll-x-contain`: the pane's end must not hand the swipe on to
        // the table's own sideways scroll.
        className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden overscroll-x-contain [contain:inline-size] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex h-full w-full" style={{ minWidth: weekContentWidth(days) }}>
          {children}
        </div>
      </div>
    </>
  );
}
