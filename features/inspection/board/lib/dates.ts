import { formatLongDate, parseSafetyDate } from "@/entities/safety/lib/dates";

const TIME = /^(\d{1,2}):(\d{2})/;

const shortFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/**
 * The board's date labels, on the Safety-wide parser (`parseSafetyDate`): a
 * bare `yyyy-mm-dd` is a calendar day with no zone shift, a timestamp
 * (`completed_at`, `found_at`) is the viewer's day.
 */

/** "Oct 13", plus ", 2025" when the year isn't `now`'s. Empty when missing. */
export const formatBoardDay = (
  value: string | null | undefined,
  now: Date = new Date(),
): string => {
  const date = parseSafetyDate(value);
  if (!date) return "";
  const short = shortFormatter.format(date);
  return date.getFullYear() === now.getFullYear() ? short : `${short}, ${date.getFullYear()}`;
};

/** "Oct 13, 2026" — the long form of the expanded row's facts and weight line; "—" when missing. */
export const formatBoardLongDay = (value: string | null | undefined): string =>
  formatLongDate(value) || "—";

/** `"14:10"` / `"14:10:00"` → `"2:10 PM"`, by string math (no zone shift). Empty when missing. */
export const formatClock = (value: string | null | undefined): string => {
  if (!value) return "";
  const match = TIME.exec(value);
  if (!match) return "";
  const hours = Number(match[1]);
  if (hours > 23) return "";
  const suffix = hours >= 12 ? "PM" : "AM";
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelve}:${match[2]} ${suffix}`;
};
