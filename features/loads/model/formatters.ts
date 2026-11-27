/**
 * Pure formatters for load-board cells.
 */

/** Format a numeric rate as USD with thousands separators, e.g. `$3,500`. */
export const formatRate = (rate: number | null | undefined): string => {
  if (rate === null || rate === undefined) return "";
  return `$${rate.toLocaleString()}`;
};

/** Format a mileage value as `1,250 mi`. */
export const formatMiles = (miles: number | null | undefined): string => {
  if (miles === null || miles === undefined) return "";
  return `${miles.toLocaleString()} mi`;
};

/** Format an RPM value as `$2.35`. */
export const formatRpm = (rpm: number | null | undefined): string => {
  if (rpm === null || rpm === undefined) return "";
  return `$${rpm.toFixed(2)}`;
};

/**
 * Format the current-stop ETA as `Aug 11, 02:30 PM`.
 *
 * The backend sends the stop's LOCAL wall-clock time WITHOUT a timezone offset
 * — the string must render as-is. Building the Date from its parts keeps the
 * viewer's timezone out of it entirely (a bare `new Date(value)` would flip a
 * date-only string to UTC midnight).
 */
export const formatEta = (value: string | null | undefined): string => {
  if (!value) return "";
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return "";
  const eta = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return eta.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/**
 * Format an ISO date string as `Mon DD, YYYY`.
 * Returns empty string for null/undefined/invalid inputs.
 */
export const formatShortDate = (value: string | null | undefined): string => {
  if (!value) return "";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
};
