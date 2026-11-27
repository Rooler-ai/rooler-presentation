"use client";

/**
 * One reply's tool calls folded into a single line — "Used 3 tools" — the way
 * assistants usually show their work: collapsed by default, the cards
 * (`ToolCallCard`, Figma 4769:96468) inside for whoever wants to see what was
 * called with what. While the reply still runs the line says so and counts up.
 * A call that waits for approval is not in here: it has its own card.
 */
import { useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconChevronDown, IconTool01 } from "@/shared/ui/icons";

/** "Using 2 tools…" while the reply runs, "Used 3 tools" once it is done. */
export function toolGroupLabel(count: number, running: boolean): string {
  const noun = count === 1 ? "tool" : "tools";
  return running ? `Using ${count} ${noun}…` : `Used ${count} ${noun}`;
}

export function ToolCallsGroup({
  count,
  running = false,
  defaultOpen = false,
  className,
  children,
}: {
  count: number;
  /** At least one call has not returned yet. */
  running?: boolean;
  defaultOpen?: boolean;
  className?: string;
  /** The cards, one per call. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (count === 0) return null;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className={cn("w-full", className)}>
      <CollapsibleTrigger className="group flex items-center gap-1.5 rounded-lg py-1 pr-1 text-left text-sm/5 font-medium text-label-secondary outline-none transition-colors hover:text-label focus-visible:text-label">
        {running ? (
          <Spinner className="size-4 shrink-0" />
        ) : (
          <IconTool01 className="size-4 shrink-0" aria-hidden />
        )}
        <span>{toolGroupLabel(count, running)}</span>
        <IconChevronDown
          className="size-4 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180"
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-2 pt-1">{children}</CollapsibleContent>
    </Collapsible>
  );
}
