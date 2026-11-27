import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * A stacked fact of a `<dl>` grid (crash facts, event facts): 13px secondary
 * label over the value.
 */
export function SafetyFact({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-[13px]/5 text-label-secondary">{label}</dt>
      <dd className="text-[13px]/5 text-label">{children}</dd>
    </div>
  );
}

/**
 * A sidebar `<dl>` row: label left in secondary, value right-aligned and
 * medium. `strong` for a totals row, `last` drops the divider.
 */
export function SafetyFactRow({
  label,
  children,
  last = false,
  strong = false,
}: {
  label: ReactNode;
  children: ReactNode;
  last?: boolean;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 text-sm",
        last ? "py-3" : "border-b border-line py-2.5",
      )}
    >
      <dt className={cn("text-label-secondary", strong && "font-semibold text-label")}>{label}</dt>
      <dd className={cn("text-right font-medium text-label", strong && "font-semibold")}>
        {children}
      </dd>
    </div>
  );
}
