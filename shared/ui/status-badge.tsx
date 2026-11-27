import { cn } from "@/shared/lib/cn";

import { TableStatusDot } from "./table-cells";

export interface StatusBadgeProps {
  label: string;
  /** Dot color — hex (e.g. `#105293`) or any CSS color. */
  color: string;
  className?: string;
  /** Minimum width (px number or CSS length) — for aligning status cells in a column. */
  minWidth?: number | string;
}

/**
 * Read-only status: a colored dot + label (the app-wide canon, matching the live
 * board). The editable twin is the shared `StatusSelector`.
 */
export function StatusBadge({ label, color, className, minWidth }: StatusBadgeProps) {
  return (
    <span
      style={minWidth != null ? { minWidth } : undefined}
      className={cn("inline-flex items-center gap-2 text-sm font-medium", className)}
    >
      <TableStatusDot color={color} className="shrink-0" />
      {label}
    </span>
  );
}
