import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/**
 * An employer card's outline action (Figma 5602:83836): 36px, 12px radius,
 * 14/20 medium. When it can't run it stays focusable (`aria-disabled`, not
 * `disabled`) and says why in a tooltip — the backend's own words, or the
 * page's "Available once the backend supports it".
 */
export function PevActionButton({
  onClick,
  blockedBy,
  pending,
  expanded,
  children,
}: {
  onClick?: () => void;
  /** Why the action can't run now; the button goes inert with this hint. */
  blockedBy?: string | null;
  pending?: boolean;
  /** The action opens a form under the card's actions; `true` while it is open. */
  expanded?: boolean;
  children: ReactNode;
}) {
  const inert = Boolean(blockedBy) || pending;
  const button = (
    <button
      type="button"
      aria-disabled={inert || undefined}
      aria-busy={pending || undefined}
      aria-expanded={expanded}
      onClick={inert ? (event) => event.preventDefault() : onClick}
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium whitespace-nowrap text-label outline-none focus-visible:ring-2 focus-visible:ring-primary [&_svg]:size-4",
        inert ? "cursor-default opacity-50" : "cursor-pointer hover:bg-surface-secondary",
      )}
    >
      {children}
    </button>
  );
  if (!blockedBy) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{blockedBy}</TooltipContent>
    </Tooltip>
  );
}
