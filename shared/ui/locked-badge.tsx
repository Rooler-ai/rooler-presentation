import * as React from "react";
import { Lock } from "lucide-react";

import { cn } from "@/shared/lib/cn";

export type LockedBadgeProps = React.ComponentPropsWithoutRef<"span">;

/**
 * "Locked" chip for a record whose writes the backend refuses with 409.
 *
 * **Deliberately inert.** It states that the record is frozen and stops there:
 * a `<span>`, no hover, nothing focusable, nothing to click. It carried a
 * disclosure popover on load detail once — which holder, what clears it — and
 * that was removed on purpose. Everything it offered has its own home: a hold
 * is released from the status actions, an invoice line has its own tab. What a
 * chip in a page title should not do is look like a control.
 *
 * If a screen needs to explain the lock, explain it where the remedy lives.
 * Do not make this clickable again.
 *
 * Shown on load detail, a driver settlement's page and an employee pay
 * statement's — the places that read `is_locked` off a *detail* response.
 * Never render it from a load or settlement list row: those list endpoints
 * always report `is_locked: false`, so a board would silently mark every
 * locked record as open.
 */
export function LockedBadge({ className, ...props }: LockedBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface-secondary px-2 text-sm font-medium whitespace-nowrap text-label-secondary",
        className,
      )}
      {...props}
    >
      <Lock className="size-4 shrink-0" aria-hidden />
      Locked
    </span>
  );
}
