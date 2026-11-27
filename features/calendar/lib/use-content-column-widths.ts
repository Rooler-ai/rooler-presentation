"use client";

import { useEffect, useState, type RefObject } from "react";

import type { Driver } from "../model/types";
import { COL } from "../ui/event-calendar/spreadsheet-week-view.shared";

/** Widths of the three identity columns, sized to their longest value. */
export interface ContentColumnWidths {
  name: number;
  truck: number;
  trailer: number;
}

/** Horizontal insets of those cells (Tailwind `pl-3 pr-2` / `px-2`), plus the 1px rule. */
const NAME_INSETS = 12 + 8 + 1;
const UNIT_INSETS = 8 + 8 + 1;
/** The contract indicator beside the name: its 12px glyph and the 6px gap. */
const NAME_INDICATOR = 12 + 6;
/** Room to breathe past the exact glyph run, so the last letter never kisses the rule. */
const SLACK = 4;
/** A column never collapses below this, so an empty board still has readable heads. */
const MIN_NAME = 120;
const MIN_UNIT = 64;

const DEFAULT_WIDTHS: ContentColumnWidths = {
  name: COL.name,
  truck: COL.truck,
  trailer: COL.trailer,
};

/**
 * Identity columns sized by content: the widest driver name, truck number and
 * trailer number on the board decide the column, so nothing is clipped and a
 * fleet of short unit numbers does not pay for a wide fixed column.
 *
 * Text is measured with the canvas API in the sheet's own font (read off the
 * host element, so a font change never desyncs it) — cheaper than laying out
 * every cell and asking the DOM. Bold and upper-case, as the cells render.
 */
export function useContentColumnWidths(
  hostRef: RefObject<HTMLElement | null>,
  drivers: Driver[],
): ContentColumnWidths {
  const [widths, setWidths] = useState<ContentColumnWidths>(DEFAULT_WIDTHS);

  useEffect(() => {
    const host = hostRef.current;
    const context = document.createElement("canvas").getContext("2d");
    if (!host || !context) return;

    const style = getComputedStyle(host);
    // The cells are `font-semibold`; the host's weight is whatever the page set.
    context.font = `600 ${style.fontSize} ${style.fontFamily}`;
    const widest = (values: (string | undefined)[], upper: boolean) =>
      values.reduce((max, value) => {
        if (!value || value === "N/A") return max;
        return Math.max(max, context.measureText(upper ? value.toUpperCase() : value).width);
      }, 0);

    const next = {
      name: Math.max(
        MIN_NAME,
        Math.ceil(
          widest(
            drivers.map((d) => d.name),
            true,
          ) +
            NAME_INDICATOR +
            NAME_INSETS +
            SLACK,
        ),
      ),
      truck: Math.max(
        MIN_UNIT,
        Math.ceil(
          widest(
            drivers.map((d) => d.truckNumber),
            false,
          ) +
            UNIT_INSETS +
            SLACK,
        ),
      ),
      trailer: Math.max(
        MIN_UNIT,
        Math.ceil(
          widest(
            drivers.map((d) => d.trailerNumber),
            false,
          ) +
            UNIT_INSETS +
            SLACK,
        ),
      ),
    };
    setWidths((current) =>
      current.name === next.name && current.truck === next.truck && current.trailer === next.trailer
        ? current
        : next,
    );
  }, [hostRef, drivers]);

  return widths;
}
