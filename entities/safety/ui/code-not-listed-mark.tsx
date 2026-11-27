"use client";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { CODE_NOT_LISTED_HINT } from "../model/violation-code";

/**
 * The small mark beside a violation code FMCSA's list doesn't carry
 * (`code_listed: false`): a warning glyph, the hint on hover / focus.
 */
export function CodeNotListedMark({ className }: { className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          tabIndex={0}
          aria-label={CODE_NOT_LISTED_HINT}
          className={cn("inline-flex shrink-0 rounded text-accent-orange", className)}
        >
          <IconAlertTriangle className="size-4" aria-hidden />
        </span>
      </TooltipTrigger>
      <TooltipContent>{CODE_NOT_LISTED_HINT}</TooltipContent>
    </Tooltip>
  );
}
