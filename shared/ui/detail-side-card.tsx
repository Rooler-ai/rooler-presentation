import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * White card of a detail page's right sidebar (Figma 1389:104147): title row
 * with an optional trailing action (status pill, button), a divider, then the
 * caller's content. Stack several in a `flex flex-col gap-1` column on the
 * secondary background.
 */
export function DetailSideCard({
  title,
  action,
  children,
  className,
  contentClassName,
  divider = true,
}: {
  title: string;
  /** Right-aligned header slot — a status badge, a small button, etc. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Drop the rule under the title — Figma cards that go straight from title to content (batch Progress). */
  divider?: boolean;
}) {
  return (
    <section className={cn("flex flex-col gap-3 bg-surface px-4 pt-3 pb-4", className)}>
      <div className="flex items-end justify-between gap-2">
        <h3 className="text-lg/6 font-semibold text-label">{title}</h3>
        {action}
      </div>
      {divider ? <div className="h-px w-full bg-line" /> : null}
      <div className={cn("flex flex-col gap-2", contentClassName)}>{children}</div>
    </section>
  );
}

/**
 * Label → value line inside a {@link DetailSideCard}: fixed-width secondary
 * label, free-form value node (text, stars, tag control…).
 */
export function DetailSideCardRow({
  label,
  children,
  className,
  labelClassName,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  /**
   * Overrides the 132px label column — a card whose labels run longer than that
   * (Figma widens them per card, e.g. the truck Finances card's 172px) sets its
   * own width here rather than letting every label wrap.
   */
  labelClassName?: string;
}) {
  return (
    <div className={cn("flex min-h-5 items-center gap-4 text-sm/5 font-medium", className)}>
      <span className={cn("w-[132px] shrink-0 text-label-secondary", labelClassName)}>
        {/* "Name :" — a label that wraps keeps its colon on the last word's line. */}
        {label.replace(/\s+:$/, "\u00a0:")}
      </span>
      <div className="min-w-0 flex-1 text-label">{children}</div>
    </div>
  );
}
