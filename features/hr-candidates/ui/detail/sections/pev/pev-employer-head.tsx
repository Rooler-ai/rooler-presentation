import type { ReactNode } from "react";

import type { PevRequestRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";

import { pevJobLine } from "../../../../lib/pev-lines";

/** The status pill's colour by the backend's tone (green | blue | amber | grey). */
const CHIP_TONE: Record<string, string> = {
  green: "text-accent-green",
  blue: "text-primary",
  amber: "text-accent-orange",
  red: "text-accent-red",
  grey: "text-label-secondary",
};

/** An employer's status pill (Figma 5588:83574): the backend's `chip_text` in its tone. */
export function PevStatusPill({
  request,
  className,
}: {
  request: PevRequestRead;
  className?: string;
}) {
  if (!request.chip_text) return null;
  return (
    <span
      className={cn(
        "flex h-6 shrink-0 items-center rounded-md border border-line bg-surface px-2 text-xs/4.5 font-medium whitespace-nowrap",
        CHIP_TONE[request.chip_tone ?? ""] ?? "text-label-secondary",
        className,
      )}
    >
      {request.chip_text}
    </span>
  );
}

/**
 * An employer card's head (Figma 5588:83571, 5602:83800): the employer
 * (18/26 medium) with its pills on the right, the job the application claims
 * under it (14/20 tertiary) — flush, or 2px apart on the answered card
 * (`className="gap-0.5"`); `jobClassName` narrows the job line where a frame
 * wraps it (the not-needed card's 560px).
 */
export function PevEmployerHead({
  request,
  aside,
  className,
  jobClassName,
}: {
  request: PevRequestRead;
  aside?: ReactNode;
  className?: string;
  jobClassName?: string;
}) {
  const job = pevJobLine(request);
  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-lg/6.5 font-medium text-label">{request.employer_name}</h3>
        {aside ? <div className="flex shrink-0 items-center gap-1">{aside}</div> : null}
      </div>
      {job ? (
        <p className={cn("text-sm/5 font-medium text-label-tertiary", jobClassName)}>{job}</p>
      ) : null}
    </div>
  );
}
