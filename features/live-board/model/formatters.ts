/**
 * Pure formatters for live-board cells.
 */

/**
 * Parse a backend timestamp as a UTC instant, tolerating both shapes the API
 * has been seen sending: naive (`2026-09-02T10:00:00`, implicitly UTC) and
 * zone-stamped (`…Z` / `…+00:00`). Blindly appending `Z` to the second kind
 * produced the "READY Invalid Date INVALID DATE" cells. `null` = unparseable —
 * render nothing rather than an Invalid Date.
 */
export const parseUtcInstant = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const hasZone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(value);
  const date = new Date(hasZone ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Format ETA ISO timestamp to `HH:MM AM/PM Mon DD`.
 */
/* Module-level formatters: `toLocale*String(locale, options)` constructs a
   fresh Intl.DateTimeFormat per call, and these run for every row on every
   realtime patch — construction is ~100x the cost of `format()`. */
const ETA_TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});
const ETA_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "2-digit",
});

export const formatETA = (etaString: string | null | undefined): string => {
  if (!etaString) return "";
  try {
    const eta = new Date(etaString);
    return `${ETA_TIME_FORMAT.format(eta)} ${ETA_DATE_FORMAT.format(eta)}`;
  } catch {
    return etaString;
  }
};

/**
 * Parse miles value to an integer (rounded up). Accepts `number | string | null | undefined`.
 * Input examples: `698.76`, `"698.76 mi"`, `null`.
 */
export const formatMiles = (milesValue: number | string | null | undefined): number => {
  if (milesValue === null || milesValue === undefined) return 0;
  const numValue =
    typeof milesValue === "string"
      ? parseFloat(milesValue.replace(/\s*mi\s*$/i, ""))
      : Number(milesValue);
  if (Number.isNaN(numValue)) return 0;
  return Math.ceil(numValue);
};
