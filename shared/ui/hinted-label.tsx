"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/**
 * A caption whose dotted underline is the affordance: it reads as plain label
 * text until you notice the dashes, then hovering explains the figure below
 * it. Use for stat captions that need provenance ("where does 690ms come
 * from?") without spending a row on an info icon per metric.
 *
 * Without a `hint` it renders as plain text — so a caller can map over a list
 * of metrics where only some are explainable.
 */
export function HintedLabel({
  children,
  hint,
  className,
}: {
  children: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  const label = (
    <span
      className={cn(
        "text-[11px] font-medium uppercase tracking-wide text-label-tertiary",
        hint && "cursor-help underline decoration-dotted decoration-from-font underline-offset-4",
        className,
      )}
    >
      {children}
    </span>
  );

  if (!hint) return label;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{label}</TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs font-normal normal-case">{hint}</TooltipContent>
    </Tooltip>
  );
}
