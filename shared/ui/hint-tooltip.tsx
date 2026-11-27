"use client";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle } from "@/shared/ui/icons";

export interface HintTooltipProps {
  /** The sentence the tooltip shows. */
  text: string;
  /** What the hint is about, read out ahead of the text ("More info: …"). */
  label?: string;
  /** Classes for the 16px glyph — `rotate-180` where the design draws it turned over. */
  iconClassName?: string;
  className?: string;
}

/**
 * A small ⓘ beside a label, with the explanation in a tooltip: a row's help
 * without spending a line under it. The trigger is a focusable `span`, not a
 * button, so it still answers hover / focus inside a disabled `FormFieldset`.
 */
export function HintTooltip({
  text,
  label = "More info",
  iconClassName,
  className,
}: HintTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          tabIndex={0}
          aria-label={`${label}: ${text}`}
          className={cn(
            "inline-flex shrink-0 cursor-help items-center text-label-tertiary outline-none hover:text-label-secondary focus-visible:text-label-secondary",
            className,
          )}
        >
          <IconInfoCircle className={cn("size-4", iconClassName)} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
