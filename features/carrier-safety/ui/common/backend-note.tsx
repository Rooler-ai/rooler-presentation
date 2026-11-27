import { IconInfoCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { formatDate } from "../../lib/format";

export interface BackendNoteProps {
  /** The response's `note` / `history_note` / `percentile_note`, verbatim. Blank renders nothing. */
  note: string | null | undefined;
  className?: string;
}

/**
 * The backend's explanatory `note`, shown as-is under the data it qualifies.
 * The handoff says always show it on insurance (§5), SMS (§10), associations
 * (§11), risk factors (§15), activity's `history_note` (§16) and MCS-150
 * signals (§17).
 */
export function BackendNote({ note, className }: BackendNoteProps) {
  const text = note?.trim();
  if (!text) return null;
  return (
    <p className={cn("flex items-start gap-1.5 text-xs leading-5 text-label-tertiary", className)}>
      <IconInfoCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

export interface SourceCaptionProps {
  /** `source` from the response (`fmcsa_company_census`, `rooler_archive`, …). */
  source?: string | null;
  /** `fetched_at` — when the data was read from FMCSA (maybe from cache). */
  fetchedAt?: string | null;
  className?: string;
}

/** Optional small "Source · as of" caption (handoff §0). */
export function SourceCaption({ source, fetchedAt, className }: SourceCaptionProps) {
  if (!source && !fetchedAt) return null;
  const parts = [
    source ? `Source: ${source}` : null,
    fetchedAt ? `as of ${formatDate(fetchedAt)}` : null,
  ];
  return (
    <p className={cn("text-xs text-label-tertiary", className)}>
      {parts.filter(Boolean).join(" · ")}
    </p>
  );
}
