import { Fragment } from "react";

import { cn } from "@/shared/lib/cn";

/** One label/value line inside a breakdown card. */
export interface SummaryRow {
  label: string;
  value: string;
}

/**
 * Grouped breakdown card: a light rounded panel listing label → value rows.
 * A two-column grid — the label column auto-sizes to its longest entry, so
 * long labels never wrap and values stay aligned regardless of the app font.
 * A generic summary primitive — pair with {@link SummaryHeadlineCard} to build
 * a detail-header summary strip.
 */
export function SummaryBreakdownCard({
  rows,
  className,
  labelClassName = "min-w-[110px]",
  valueClassName,
}: {
  rows: SummaryRow[];
  className?: string;
  /**
   * Minimum label column width. Keep it a `min-w-*`: a definite `w-*` becomes
   * the item's max-content contribution, which freezes the `max-content`
   * column at that width and leaves a longer `whitespace-nowrap` label
   * painting over the value beside it.
   */
  labelClassName?: string;
  /** Optional fixed value column width (e.g. `w-[80px]`, Figma 798:24424). */
  valueClassName?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[max-content_1fr] items-center gap-x-3 gap-y-0.5 rounded-xl border border-line bg-surface-card p-3 text-sm/5 font-medium",
        className,
      )}
    >
      {rows.map((row) => (
        <Fragment key={row.label}>
          <span className={cn("whitespace-nowrap text-label-secondary", labelClassName)}>
            {row.label}
          </span>
          <span className={cn("text-label", valueClassName)}>{row.value}</span>
        </Fragment>
      ))}
    </div>
  );
}

/** Headline figure card (e.g. Load pay / Net / Payout) — a label over a large amount. */
export function SummaryHeadlineCard({
  label,
  value,
  className,
  size = "lg",
  valueClassName = "text-label",
}: {
  label: string;
  value: string;
  className?: string;
  /**
   * `lg` (default) — 24px figure, 8px gap (settlement/payroll header strips).
   * `md` — 20px/28 figure, 4px gap (driver-balances cards, Figma 798:24424).
   */
  size?: "lg" | "md";
  /** The figure's colour — replaces `text-label`, e.g. `text-accent-red` for a shortfall. */
  valueClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-[200px] flex-col justify-center self-stretch rounded-xl border border-line bg-surface-card p-3",
        size === "md" ? "gap-1" : "gap-2",
        className,
      )}
    >
      <span className="text-sm/5 font-medium text-label-secondary">{label}</span>
      <span
        className={cn(
          "font-semibold tabular-nums",
          size === "md" ? "text-xl/7" : "text-2xl/8",
          valueClassName,
        )}
      >
        {value}
      </span>
    </div>
  );
}
