import { formatDistance } from "date-fns";

import { parseServerDateTime } from "@/shared/lib/format";

/**
 * How long ago a note (or a reply) was written: "2 minutes ago".
 *
 * The notes API sends `created_at` in UTC without a zone
 * ("2026-11-24T07:05:57.986065"). Read by `new Date`, that is the reader's
 * local time, so a note written a moment ago read "about 5 hours ago" in
 * Tashkent; `parseServerDateTime` reads it as UTC (and still takes a value
 * that carries its zone). Empty when the time is missing or unreadable.
 */
export const noteTimeAgo = (
  createdAt: string | null | undefined,
  now: Date = new Date(),
): string => {
  const at = parseServerDateTime(createdAt);
  return at ? formatDistance(at, now, { addSuffix: true }) : "";
};
