/**
 * Sheet geometry, kept out of `spreadsheet.tsx` so the loading skeleton can
 * match it without importing that module — which would pull the jspreadsheet
 * bundle into the main chunk it is lazy-loaded to avoid.
 */

/** Default column width (px) for a plain text column on the sheet. */
export const SPREADSHEET_COL_WIDTH = 200;

/** Row height (px): dense, but with enough air around the text to read as a
 *  sheet. Action buttons are shrunk to fit via `spreadsheet.css` so they never
 *  drive the height past this. */
export const SPREADSHEET_ROW_HEIGHT = 34;

/**
 * The loading bar of one sheet cell — shared by the whole-sheet skeleton (before
 * the rows arrive) and by the per-cell stand-in a React cell shows until it
 * mounts, so the two read as one continuous loading state. `SKELETON_BAR_WIDTHS`
 * rotates by `row + column`, the same rotation the grid's skeleton uses.
 */
export const SKELETON_BAR_CLASS = "animate-pulse rounded-sm bg-primary/10 h-3";
export const SKELETON_BAR_WIDTHS = [
  "w-[72%]",
  "w-[55%]",
  "w-[88%]",
  "w-[40%]",
  "w-[64%]",
  "w-[92%]",
] as const;
