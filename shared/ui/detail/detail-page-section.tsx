"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/** The design-refresh grid's own metrics: a 44px header over 44px rows. */
const TABLE_HEADER_PX = 44;
const TABLE_ROW_PX = 44;

/**
 * A table with no rows still renders a header plus its "no results" placeholder,
 * which is taller than a single row. Capping below that clips the placeholder
 * into an unreadable sliver, so the cap never goes under two rows — sections
 * designed for one row still collapse to that height once they have data,
 * because the table sizes itself (`autoHeight`).
 */
const MIN_CAP_ROWS = 2;

/**
 * Height of a table showing `maxRows` rows under its header. Detail-page
 * sections cap their table at a row count rather than letting it run the page's
 * height — past the cap the table scrolls inside its section.
 */
export const detailTableMaxHeightPx = (maxRows: number) =>
  TABLE_HEADER_PX + Math.max(maxRows, MIN_CAP_ROWS) * TABLE_ROW_PX;

export type DetailPageSectionProps = {
  title: string;
  /** Right-aligned header slot — a "Create …" button, a filter, etc. */
  action?: ReactNode;
  /**
   * Rows shown before the body starts scrolling — a ceiling for long lists
   * (pair with the table's `autoHeight`). The body also keeps a two-row FLOOR
   * so an empty table holds its frame instead of collapsing to a sliver.
   * Omit for a body that sizes itself freely.
   */
  maxRows?: number;
  className?: string;
  children: ReactNode;
};

/**
 * One titled block of a detail page's tab (Figma 1425:105805 / 1425:107146):
 * an 18px semibold title over its content, on a `surface` card. Sections are
 * stacked with a 1-unit gap so the page background reads as a divider between
 * them.
 */
export function DetailPageSection({
  title,
  action,
  maxRows,
  className,
  children,
}: DetailPageSectionProps) {
  return (
    // `h-full` so a section stretched by its grid row (side-by-side columns
    // whose first sections must share a baseline) passes that height on.
    // 8px title→body gap, per the section canon (Figma 1859:149397).
    <section className={cn("flex h-full flex-col gap-2 bg-surface px-4 py-3", className)}>
      {action ? (
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg/6 font-semibold text-label">{title}</h2>
          {action}
        </div>
      ) : (
        <h2 className="text-lg/6 font-semibold text-label">{title}</h2>
      )}
      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col"
        style={
          maxRows
            ? {
                maxHeight: `${detailTableMaxHeightPx(maxRows)}px`,
                minHeight: `${detailTableMaxHeightPx(MIN_CAP_ROWS)}px`,
              }
            : undefined
        }
      >
        {children}
      </div>
    </section>
  );
}
