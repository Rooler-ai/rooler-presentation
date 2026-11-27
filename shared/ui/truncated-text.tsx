"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/** Past this many characters the tooltip widens, so a long text reads as lines, not a column. */
const WIDE_TOOLTIP_FROM = 80;

const CLAMP_CLASS = {
  1: "block truncate",
  2: "line-clamp-2",
  3: "line-clamp-3",
} as const;

export interface TruncatedTextProps {
  children: ReactNode;
  /** Lines the text may take before it ends in "…" (1 = a single line). */
  lines?: 1 | 2 | 3;
  /** What the tooltip shows; defaults to `children`. */
  tooltip?: ReactNode;
  className?: string;
}

/**
 * Text that keeps to its space: `lines` lines, then "…", with the whole text
 * in a tooltip on hover. A text that fits gets no tooltip — it would only
 * repeat what is visible. A long text gets a wider tooltip, which scrolls past
 * 60% of the window instead of covering the page. Screen readers always read
 * the whole text (the clamp is visual only).
 */
export function TruncatedText({ children, lines = 1, tooltip, className }: TruncatedTextProps) {
  const triggerRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);

  const onOpenChange = (next: boolean) => {
    const el = triggerRef.current;
    if (!next || !el) {
      setOpen(false);
      return;
    }
    // Measured when the pointer arrives, so a resize since the last hover counts.
    const clipped = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
    setWide((el.textContent ?? "").length > WIDE_TOOLTIP_FROM);
    setOpen(clipped);
  };

  return (
    <Tooltip open={open} onOpenChange={onOpenChange}>
      {/* `asChild`: the ref lands on the span, not on a button. */}
      <TooltipTrigger asChild ref={triggerRef as Ref<HTMLButtonElement>}>
        <span className={cn("min-w-0 max-w-full", CLAMP_CLASS[lines], className)}>{children}</span>
      </TooltipTrigger>
      <TooltipContent
        className={cn(
          "max-h-[60vh] overflow-y-auto text-[13px]/5 break-words whitespace-normal",
          wide && "max-w-105",
        )}
        // The content is portalled, but React still bubbles its clicks to the
        // trigger's ancestors — a filter card must not toggle from in here.
        onClick={(event) => event.stopPropagation()}
      >
        {tooltip ?? children}
      </TooltipContent>
    </Tooltip>
  );
}
