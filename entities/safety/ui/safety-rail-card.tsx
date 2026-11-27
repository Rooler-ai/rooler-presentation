import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

const VARIANT_CLASSES = {
  card: {
    root: "gap-2.5 rounded-xl border border-line bg-surface-card px-5 py-4 text-sm/5 text-label",
    title: "text-base/6 font-medium",
  },
  panel: {
    root: "gap-2 bg-surface px-4 pt-3 pb-4 text-sm/5 font-medium text-label-secondary",
    title: "text-lg/6 font-semibold",
  },
} as const;

/**
 * An explainer card of a Safety board's right rail ("Where this list comes
 * from", "How the measures work"…). `card` (the default): a bordered card,
 * 16px medium title, 14px body (the settings-section scale), stacked in an
 * `<aside className="flex flex-col gap-4">`. `panel`: the design refresh's
 * white panel on the secondary background (Crashes, Figma 6058:90226) — no
 * border, an 18px semibold title over 14px medium secondary text, stacked 4px
 * apart (`gap-1`).
 */
export function SafetyRailCard({
  title,
  action,
  variant = "card",
  children,
  className,
}: {
  title: string;
  /** Right of the title — a link or small button. */
  action?: ReactNode;
  variant?: keyof typeof VARIANT_CLASSES;
  children: ReactNode;
  className?: string;
}) {
  const classes = VARIANT_CLASSES[variant];
  return (
    <section className={cn("flex flex-col", classes.root, className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 className={cn("text-label", classes.title)}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
