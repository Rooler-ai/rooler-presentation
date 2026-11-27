import { cn } from "@/shared/lib/cn";

export interface ExportCountBadgeProps {
  /** Rows the export covers. Renders nothing at 0. */
  count: number;
  /**
   * `corner` straddles the button's top-right corner (a standalone icon
   * button). `inset` sits just inside it — for a cell of a `ButtonsGroup`,
   * whose `overflow-hidden` would clip a corner badge.
   */
  placement?: "corner" | "inset";
}

/**
 * The count on a toolbar Export button — checked rows, or the narrowed board's
 * total. Same filled `bg-primary` pill the Filter / Sort buttons wear. The
 * parent must be `relative`.
 */
export function ExportCountBadge({ count, placement = "corner" }: ExportCountBadgeProps) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "pointer-events-none absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground tabular-nums",
        placement === "corner" ? "-top-1 -right-1" : "top-0.5 right-0.5",
      )}
      aria-hidden
    >
      {count}
    </span>
  );
}
