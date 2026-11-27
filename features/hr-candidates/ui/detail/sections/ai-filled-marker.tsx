"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconStar06 } from "@/shared/ui/icons";

/**
 * The muted sparkle beside a value the case's AI call filled in
 * (`ai_call.filled_fields`). Informational only — the field edits as usual.
 */
export function AiFilledMarker() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label="Filled by AI call"
          tabIndex={0}
          className="inline-flex shrink-0 rounded-sm text-label-tertiary outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <IconStar06 className="size-3.5" aria-hidden="true" />
        </span>
      </TooltipTrigger>
      <TooltipContent>Filled by AI call</TooltipContent>
    </Tooltip>
  );
}
