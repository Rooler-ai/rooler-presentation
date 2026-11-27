import { cn } from "@/shared/lib/cn";

export interface ProgressCellProps {
  /** Completed units (e.g. applied installments, finished steps). */
  done: number;
  total: number;
  /**
   * `sm` (default) — 6px bar, 12px muted label.
   * `md` — 10px bar, 14px label (design refresh, Figma 810:25253).
   */
  size?: "sm" | "md";
  /**
   * Fill of an in-progress `md` bar: `green` (driver-balances tables) or
   * `primary` (the PTI Step column, Figma 2264:181274). Ignored at `sm`, whose
   * fill is always `primary`.
   */
  tone?: "green" | "primary";
  className?: string;
}

/**
 * Compact table-cell progress indicator: a slim bar plus a `done/total`
 * fraction. Switches to emerald once complete. Renders an em dash when
 * `total` is 0/unknown.
 */
export function ProgressCell({
  done,
  total,
  size = "sm",
  tone = "green",
  className,
}: ProgressCellProps) {
  if (total <= 0) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  const pct = Math.min(100, Math.round((done / total) * 100));
  const complete = done >= total;
  const isMd = size === "md";
  return (
    <div className={cn("flex w-full items-center", isMd ? "gap-3" : "gap-2", className)}>
      <div
        className={cn(
          "flex-1 overflow-hidden rounded-full",
          isMd ? "h-2.5 bg-surface-tertiary" : "h-1.5 bg-muted",
        )}
      >
        <div
          className={cn(
            "h-full",
            isMd ? "rounded-r-full" : "rounded-full",
            complete
              ? "bg-emerald-500"
              : isMd && tone === "green"
                ? "bg-accent-green"
                : "bg-primary",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={cn(
          "shrink-0 tabular-nums",
          isMd ? "text-sm/5 font-medium text-label" : "text-xs text-muted-foreground",
        )}
      >
        {done}/{total}
      </span>
    </div>
  );
}
