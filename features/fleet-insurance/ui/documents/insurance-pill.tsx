import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge } from "@/shared/ui";

import type { Pill } from "../../lib/documents";
import { INSURANCE_TONE_PILL_CLASS } from "../../model/types";

/** A document / schedule-check / match pill in the insurance tones. */
export function InsurancePill({ pill, className }: { pill: Pill; className?: string }) {
  return (
    <OutlineStatusBadge
      label={pill.label}
      className={cn(INSURANCE_TONE_PILL_CLASS[pill.tone], className)}
    />
  );
}

/** "Couldn't load …" line with a retry, for a section whose read failed. */
export function SectionLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 text-sm/5 font-medium text-label-secondary">
      <span>{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 font-semibold text-primary hover:underline"
      >
        Try again
      </button>
    </div>
  );
}
