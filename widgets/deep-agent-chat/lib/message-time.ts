import { format } from "date-fns";

/**
 * The AI API sends timestamps without a zone ("2026-09-28T12:34:55.961890"); they
 * are UTC. A timestamp that names its zone is taken as it is.
 */
export function parseApiTimestamp(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso);
  const date = new Date(zoned ? iso : `${iso}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "11:22" for today, "Sep 24, 11:22" before — the time under a chat message. */
export function messageTimeLabel(iso: string | null | undefined, now: Date = new Date()): string {
  const date = parseApiTimestamp(iso);
  if (!date) return "";
  return date.toDateString() === now.toDateString()
    ? format(date, "HH:mm")
    : format(date, "MMM d, HH:mm");
}
