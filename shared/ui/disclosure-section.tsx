"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";

/**
 * A bordered "Advanced" disclosure: one titled row that opens a stack of
 * fields. Wraps the unstyled Radix collapsible with the house chrome so a
 * settings panel doesn't hand-roll the border + chevron each time.
 */
export function DisclosureSection({
  title,
  defaultOpen = false,
  children,
  className,
}: {
  title: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn("rounded-[10px] border border-line", className)}
    >
      <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium text-label">
        {title}
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-label-tertiary transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-4 border-t border-line px-3 py-3">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
