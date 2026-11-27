/**
 * Pure helpers behind the candidates kanban (Figma 6958:117292): a column's
 * subtitle ("1 over") and a card's time-in-stage chip ("2d" / "today"). The
 * numbers are the server's (`GET /hr/candidates/board`, BAC-524, BAC-539).
 */

/** The card chip's short form: "today", "1d", "12d". */
export const formatDaysShort = (days: number): string => (days === 0 ? "today" : `${days}d`);

/**
 * A stage column's subtitle: how many of its candidates are past their time
 * limit (`over_limit_count`, counted over the whole column under the toolbar's
 * filters) — "1 over", `null` when nobody is. The limit itself is per card now
 * (company × position type), so the column can't name one.
 */
export const kanbanColumnSubtitle = (overLimitCount: number): string | null =>
  overLimitCount > 0 ? `${overLimitCount} over` : null;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})/;

/** The local calendar day of a date-only string or a timestamp, as a UTC-midnight epoch. */
const localDayOf = (date: string): number | null => {
  const match = DATE_ONLY.exec(date);
  if (!match) return null;
  // A bare date is a calendar day already.
  if (date.length === 10) {
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  // A timestamp (`archives_on` is the backend's UTC moment of the archive):
  // the day it falls on for this viewer, not the UTC date it is written in.
  const instant = new Date(date);
  if (Number.isNaN(instant.getTime())) return null;
  return Date.UTC(instant.getFullYear(), instant.getMonth(), instant.getDate());
};

/**
 * Whole calendar days from `today` (local) to an `archives_on` date or
 * moment ("2026-11-25", "2026-11-25T03:00:00Z" — read on the viewer's
 * calendar), `null` when it doesn't read. Past dates are negative.
 */
export const daysUntilDate = (date: string | null | undefined, today: Date): number | null => {
  const target = date ? localDayOf(date) : null;
  if (target == null) return null;
  const from = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - from) / 86_400_000);
};

/**
 * The card's warning chip for the automatic No response archive
 * (`archives_on`, set only inside the company's warning window): "Archives in
 * 3 days", "Archives tomorrow", "Archives today"; `null` without a date.
 */
export const archivesOnLabel = (
  archivesOn: string | null | undefined,
  today: Date = new Date(),
): string | null => {
  const days = daysUntilDate(archivesOn, today);
  if (days == null) return null;
  if (days <= 0) return "Archives today";
  if (days === 1) return "Archives tomorrow";
  return `Archives in ${days} days`;
};

/** The card's "Source:" value — source, plus the referrer when there is one. */
export const candidatePlatformLabel = (
  sourceName: string | null,
  referrerName: string | null,
): string | null => {
  const parts = [sourceName, referrerName].filter((part): part is string => Boolean(part?.trim()));
  return parts.length > 0 ? parts.join(" · ") : null;
};
