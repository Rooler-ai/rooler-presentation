/**
 * Waypoint timestamps are WALL CLOCK, not instants.
 *
 * A stop's schedule is stored as a plain date and a plain time, and the API's
 * `date-time` actuals (`check_in` / `check_out`) follow the same convention the
 * rest of this app uses for datetime fields (`DateTimeField`, the meetings
 * `ScheduledAtPicker`): `YYYY-MM-DDTHH:MM`, no offset, read back exactly as
 * written. Converting to UTC on the way out — `toISOString()` — shifts the
 * driver's arrival by the viewer's offset and stores a time nobody entered.
 *
 * So these helpers only ever move the characters around; no timezone maths
 * happens anywhere in the round trip.
 */

/** `2026-08-20T05:00:00(Z|+05:00)?` → `{ date: "2026-08-20", time: "05:00" }`. */
export function splitWallClock(value: string | null | undefined): { date: string; time: string } {
  const match = value?.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  return match ? { date: match[1]!, time: match[2]! } : { date: "", time: "" };
}

/**
 * The halves back into one stamp for the API.
 *
 * - both blank → `null`, which is how a stamp gets cleared;
 * - both set → `YYYY-MM-DDTHH:MM:00`, the exact time on screen;
 * - exactly one set → `undefined`, meaning "don't touch this field". The schema
 *   already refuses a half-set stamp; this is the belt to those braces, so a
 *   half-set value can never reach the API as a `null` that wipes a real
 *   check-in the driver recorded.
 */
export function joinWallClock(date: string, time: string): string | null | undefined {
  if (!date && !time) return null;
  if (!date || !time) return undefined;
  return `${date}T${time}:00`;
}

/**
 * A wall-clock stamp as a Date built from its own digits — for formatting only.
 * Never `new Date(value)`: that reads a trailing `Z` as UTC and re-prints the
 * stamp in the viewer's timezone, which is the shift this module exists to
 * avoid. Null when the string isn't one.
 */
export function wallClockToDate(value: string | null | undefined): Date | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  const parsed = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second ?? 0),
  );
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
