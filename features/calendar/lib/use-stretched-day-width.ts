"use client";

import { useEffect, useState, type RefObject } from "react";

import { COL, fixedColsWidth } from "../ui/event-calendar/spreadsheet-week-view.shared";
import type { ContentColumnWidths } from "./use-content-column-widths";

/**
 * Width of one day column so the board fills the space it is given.
 *
 * Every other column has a set width — the identity columns from their content,
 * the totals from what a dollar figure needs — so the leftover width is shared out over the seven day columns,
 * which are the only ones whose content benefits from more room. `COL.day` is
 * the floor: below it the board stops shrinking and its scroller takes over,
 * rather than squeezing a load's rate / number / miles into an unreadable
 * column.
 *
 * Measured off the element the caller nominates as the available space (the
 * scroller), and re-measured on resize — the sidebar collapsing is a resize of
 * this element, not of the window.
 */
export function useStretchedDayWidth(
  ref: RefObject<HTMLElement | null>,
  dayCount: number,
  identity: ContentColumnWidths,
): number {
  const [dayWidth, setDayWidth] = useState<number>(COL.day);

  useEffect(() => {
    const element = ref.current;
    if (!element || dayCount <= 0) return;

    const measure = () => {
      // `clientWidth` excludes the scrollbar, so widening to fill it can never
      // be what puts the scrollbar there.
      const available = element.clientWidth - FRAME_BORDERS;
      const spare = available - fixedColsWidth(identity);
      setDayWidth(Math.max(COL.day, Math.floor(spare / dayCount)));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, dayCount, identity]);

  return dayWidth;
}

/** The board frame's 1px left + right rule, which is inside `clientWidth`. */
const FRAME_BORDERS = 2;
