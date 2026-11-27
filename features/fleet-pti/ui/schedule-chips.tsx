import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * 32px segmented chip — a bordered pill split into hairline-ruled cells. Carries
 * a schedule's cadence and targets in the Recurring list (Figma 2264:184464) and
 * on the schedule page (Figma 2362:40858).
 */
export function ChipGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex h-8 shrink-0 items-center divide-x divide-line overflow-hidden rounded-xl border border-line bg-surface",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** A text cell of a {@link ChipGroup}. */
export const chipCellClassName =
  "flex h-full items-center justify-center gap-1.5 px-2 text-xs/4 font-medium text-label";

/**
 * Leading icon cell of a {@link ChipGroup}. `tinted` fills it — how the schedule
 * page draws it, against the list's plain white.
 */
export function ChipIconCell({
  children,
  tinted = false,
}: {
  children: ReactNode;
  tinted?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex h-full items-center justify-center text-label-secondary",
        tinted ? "w-[34px] bg-surface-secondary" : "w-8",
      )}
    >
      {children}
    </span>
  );
}
