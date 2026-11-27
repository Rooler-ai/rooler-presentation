"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { cn } from "@/shared/lib/cn";

export interface RoolerEstimateLabelProps {
  /** Tooltip text; defaults to the generic "ours, not FMCSA's" line. */
  tooltip?: string;
  className?: string;
}

/**
 * The "Rooler estimate" pill. Anything Rooler computed — a property carrier's
 * SMS percentile (`percentile_source: "rooler_estimate"`), `iss_estimate`,
 * `estimated_sms_points` — carries it, and is never presented as FMCSA's.
 */
export function RoolerEstimateLabel({ tooltip, className }: RoolerEstimateLabelProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex h-5 shrink-0 items-center rounded-full border border-line bg-surface-secondary px-2 text-[11px] leading-none font-medium text-label-secondary",
            className,
          )}
        >
          Rooler estimate
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        {tooltip ?? "Calculated by Rooler from FMCSA's public data — not an FMCSA figure."}
      </TooltipContent>
    </Tooltip>
  );
}
