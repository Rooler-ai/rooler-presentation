/**
 * Width of the AI chat page's history column: dragged by its left edge and
 * remembered per browser (`ai-chat:history-width`, next to `ai-chat:history-open`).
 */
export const HISTORY_WIDTH_KEY = "ai-chat:history-width";
export const HISTORY_WIDTH_DEFAULT = 256;
export const HISTORY_WIDTH_MIN = 220;
export const HISTORY_WIDTH_MAX = 480;
/** One arrow-key press on the resize handle. */
export const HISTORY_WIDTH_STEP = 16;

export const clampHistoryWidth = (width: number): number =>
  Math.round(Math.max(HISTORY_WIDTH_MIN, Math.min(HISTORY_WIDTH_MAX, width)));

/** The remembered width, or the default for nothing / junk stored. */
export const parseHistoryWidth = (stored: string | null): number => {
  const width = stored === null ? NaN : Number.parseInt(stored, 10);
  return Number.isFinite(width) ? clampHistoryWidth(width) : HISTORY_WIDTH_DEFAULT;
};

/**
 * The column sits at the right edge and grows to the left: dragging the
 * handle left (a smaller `x`) widens it.
 */
export const widthFromDrag = (startWidth: number, startX: number, x: number): number =>
  clampHistoryWidth(startWidth + (startX - x));
