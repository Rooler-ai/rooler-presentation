import { cn } from "@/shared/lib/cn";

import { OCCURRENCE_STATUS_LABELS } from "../model/labels";
import type { PTIOccurrenceStatus } from "../model/types";

/** Occurrence status text color on the design-refresh chip (Figma 1948:153255). */
const TONES: Record<PTIOccurrenceStatus, string> = {
  pending: "text-label-secondary",
  in_progress: "text-accent-orange",
  submitted: "text-label",
  approved: "text-accent-green",
  rejected: "text-accent-red",
};

/**
 * Design-refresh status chip: white pill with a hairline border, the 12px
 * label carrying the status color. Shared by the occurrences table and the
 * review screen's summary card.
 */
export function OccurrenceStatusBadge({
  status,
  className,
}: {
  status: PTIOccurrenceStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center justify-center rounded-[10px] border border-line bg-surface px-2 text-xs/4 font-medium whitespace-nowrap",
        TONES[status],
        className,
      )}
    >
      {OCCURRENCE_STATUS_LABELS[status]}
    </span>
  );
}
