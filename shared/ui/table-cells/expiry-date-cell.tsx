"use client";

import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";

/** Inside this many days an expiry is worth flagging — the backend's own threshold. */
const EXPIRING_SOON_DAYS = 30;

const MS_PER_DAY = 86_400_000;

/** Whole days from today to `date`, negative once it is past. */
function daysUntil(date: string): number | null {
  const target = new Date(date);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - Date.now()) / MS_PER_DAY);
}

export interface TableExpiryDateCellProps {
  expiresOn: string | null;
  /**
   * The backend's own `days_left` where it computed one. Preferred over the
   * client's arithmetic: it is what the `warnings[]` strings were derived from,
   * and the two must not disagree on the same row.
   */
  daysLeft?: number | null;
  /** Shown in place of the date when there is nothing on file at all. */
  missingLabel?: string;
}

/**
 * A compliance date (insurance, registration, CDL, medical card) with its
 * urgency: red once past, amber inside 30 days, plain otherwise.
 */
export function TableExpiryDateCell({
  expiresOn,
  daysLeft,
  missingLabel,
}: TableExpiryDateCellProps) {
  if (!expiresOn) {
    return (
      <span className={cn("text-sm", missingLabel ? "text-red-600" : "text-muted-foreground")}>
        {missingLabel ?? "—"}
      </span>
    );
  }

  const left = daysLeft ?? daysUntil(expiresOn);
  const expired = left != null && left < 0;
  const soon = left != null && left >= 0 && left <= EXPIRING_SOON_DAYS;

  return (
    <span
      className={cn(
        "text-sm",
        expired && "font-medium text-red-600",
        soon && "font-medium text-amber-600",
        !expired && !soon && "text-label",
      )}
    >
      {formatDate(expiresOn)}
      {expired ? " · expired" : soon ? ` · ${left}d` : ""}
    </span>
  );
}
