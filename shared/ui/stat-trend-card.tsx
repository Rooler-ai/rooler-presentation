import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconTrendUp01 } from "@/shared/ui/icons";

export interface StatTrendCardProps {
  label: string;
  /** Pre-formatted figure ("340k", "5 200 m", "13"). */
  value: string;
  /**
   * Faded symbol *before* the figure at figure size — the "$" of "$24.6k"
   * (Figma 1483:110303). Currency reads as a unit, not part of the number, so
   * the design drops it to 40% like the trailing units.
   */
  valuePrefix?: string;
  /** Faded unit glued after the figure at figure size — the "%" of "8%" (Figma 1729:124325). */
  valueUnit?: string;
  /** Smaller faded companion beside the figure ("of 450$", "of 12 days", a rating). */
  valueSuffix?: ReactNode;
  /** Figure size override — the HR cards run 28px against the summary strip's 32px. */
  valueClassName?: string;
  /**
   * Label override — for a strip whose Figma labels are single-line
   * (`truncate`, the dispatcher summary) rather than wrapping.
   */
  labelClassName?: string;
  /** Comparison caption under the divider ("Up 3% vs last month"). */
  trend?: {
    label: string;
    /** Flips the arrow; `"none"` drops it for a plain descriptive caption. */
    direction?: "up" | "down" | "none";
    /**
     * Caption colour, independent of the figure's `tone` — a green "+8%" can sit
     * under a black figure, a red target under another. Defaults to green
     * (`positive`); a `negative` figure still forces its caption red.
     */
    tone?: "positive" | "negative" | "muted";
  };
  /** `negative` paints the figure and the trend caption `accent-red` (Net position). */
  tone?: "default" | "negative";
  className?: string;
}

/**
 * "Total …" stat card of a detail-page summary strip (Figma 1483:110176):
 * label over a large figure on the card background, then an inset divider and
 * a trend caption. Compose a strip by laying several in a `flex`/`grid gap-2`
 * white container.
 */
export function StatTrendCard({
  label,
  value,
  valuePrefix,
  valueUnit,
  valueSuffix,
  valueClassName,
  labelClassName,
  trend,
  tone = "default",
  className,
}: StatTrendCardProps) {
  const toneColor = tone === "negative" ? "text-accent-red" : undefined;

  // A negative figure drags its caption red too; otherwise the caption paints
  // itself (green by default), independent of the figure. Semantic green, not
  // `text-primary` — the brand hue is blue and would leak into "Up X%".
  const captionColor =
    toneColor ??
    (trend?.tone === "negative"
      ? "text-accent-red"
      : trend?.tone === "muted"
        ? "text-label-secondary"
        : "text-accent-green");

  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col rounded-2xl border border-line bg-surface-card",
        className,
      )}
    >
      {/* Without a trend caption the card is just this block, so it closes its
          own 12px padding instead of leaving the figure on the bottom edge. */}
      <div className={cn("flex flex-1 flex-col gap-1 px-3 pt-3", !trend && "pb-3")}>
        <span className={cn("text-sm/6 font-medium text-label-secondary", labelClassName)}>
          {label}
        </span>
        <span className="flex min-w-0 items-end gap-1">
          <span
            className={cn(
              "truncate font-semibold tabular-nums",
              valueClassName ?? "text-[32px]/10",
              toneColor ?? "text-label",
            )}
          >
            {/* `opacity-40`, not a fixed colour: the faded parts take the
                figure's own tone, so the "$" of a red Net position fades red
                too rather than staying grey (Figma 1483:110176). */}
            {valuePrefix ? <span className="opacity-40">{valuePrefix}</span> : null}
            {value}
            {valueUnit ? <span className="opacity-40">{valueUnit}</span> : null}
          </span>
          {valueSuffix != null ? (
            <span
              className={cn(
                "truncate text-[16px]/[31px] font-semibold tabular-nums opacity-40",
                toneColor ?? "text-label",
              )}
            >
              {valueSuffix}
            </span>
          ) : null}
        </span>
      </div>
      {trend ? (
        <>
          <div className="mx-3 mt-2 border-t border-line" />
          <div className={cn("flex items-center gap-1.5 px-3 pt-2 pb-3", captionColor)}>
            <span className="text-xs/5 font-medium">{trend.label}</span>
            {trend.direction !== "none" ? (
              <IconTrendUp01
                className={cn("size-4 shrink-0", trend.direction === "down" && "-scale-y-100")}
              />
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

/**
 * A `StatTrendCard` while its figure loads: the same frame and line boxes
 * (label, 40px figure, the rule and the trend caption), each holding a bar —
 * the strip keeps the loaded cards' height, so nothing under it moves.
 */
export function StatTrendCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "flex min-w-0 flex-1 flex-col rounded-2xl border border-line bg-surface-card",
        className,
      )}
    >
      <div className="flex flex-1 flex-col gap-1 px-3 pt-3">
        <span className="flex h-6 items-center">
          <Skeleton className="h-3.5 w-24" />
        </span>
        <span className="flex h-10 items-center">
          <Skeleton className="h-7 w-16" />
        </span>
      </div>
      <div className="mx-3 mt-2 border-t border-line" />
      <div className="flex px-3 pt-2 pb-3">
        <span className="flex h-5 items-center">
          <Skeleton className="h-3 w-28" />
        </span>
      </div>
    </div>
  );
}
