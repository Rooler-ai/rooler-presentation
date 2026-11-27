"use client";

import { useState, type ReactNode } from "react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { IconChevronDown } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

export interface HistoricalSectionProps {
  /** Records outside the 24-month window — usually `counts.historical`. `0` renders nothing. */
  count: number;
  children: ReactNode;
  /** Header text before the count. */
  label?: string;
  /**
   * Muted text after the count. Defaults to the 24-month SMS-window line; pass
   * your own for a fold that is not windowed (e.g. ended insurance filings),
   * or `null` for none.
   */
  caption?: ReactNode;
  /** Called the first time it is opened — fetch `period=historical` lazily from here. */
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
  className?: string;
}

/**
 * The collapsed, labelled "Historical (N)" fold under a list's current
 * records (handoff §0, the 24-month rule): part of the public record, never
 * hidden, never mixed into headline numbers. Rows inside should show their age
 * (`formatAgeMonths(item.age_months)`).
 */
export function HistoricalSection({
  count,
  children,
  label = "Historical",
  caption = "older than 24 months — outside FMCSA's SMS window",
  onOpenChange,
  defaultOpen = false,
  className,
}: HistoricalSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  if (count <= 0) return null;

  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        onOpenChange?.(next);
      }}
      className={cn("rounded-xl border border-line bg-surface", className)}
    >
      <CollapsibleTrigger className="flex w-full items-center gap-2 px-4 py-3 text-left">
        <span className="text-sm font-medium text-label">
          {label} ({count.toLocaleString("en-US")})
        </span>
        {caption ? <span className="text-xs text-label-tertiary">{caption}</span> : null}
        <IconChevronDown
          className={cn(
            "ml-auto size-4 text-label-tertiary transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-line px-4 py-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}
