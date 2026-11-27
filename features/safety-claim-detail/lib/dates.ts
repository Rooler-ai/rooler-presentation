/**
 * The claim page's date labels are the Safety kit's. The deep path keeps the
 * lib unit-testable: the barrel drags hooks/realtime into the graph.
 */
import { formatDateTimeLabel, formatLongDate } from "@/entities/safety/lib/dates";

export {
  dayToTimestamp,
  formatDateTimeLabel,
  formatLongDate,
  formatShortDate,
  isSameDay,
  parseSafetyDate as parseClaimDate,
  timestampToDay,
  todayIso,
} from "@/entities/safety/lib/dates";

/** A date-only incident comes back as midnight UTC ("2026-10-02T00:00:00Z"). */
const MIDNIGHT_UTC = /^(\d{4}-\d{2}-\d{2})T00:00(?::00(?:\.0+)?)?(?:Z|\+00:00)?$/;

/**
 * The incident's moment: "Oct 2, 2026, 1:20 AM" when a time was entered, the day
 * alone ("Oct 2, 2026") when only the date was — never midnight UTC shown as a
 * local time ("5:00 AM" in Tashkent). "" when missing.
 */
export const formatIncidentWhen = (value: string | null | undefined): string => {
  if (!value) return "";
  const day = MIDNIGHT_UTC.exec(value)?.[1] ?? (value.includes("T") ? null : value);
  return day ? formatLongDate(day) : formatDateTimeLabel(value);
};
