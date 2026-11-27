import type { ElementType, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * White edit-mode card with the round-icon header — the form-mode counterpart
 * of `InfoGridCard`'s header. Promoted from the truck detail page's edit mode
 * on work orders becoming its second consumer (ADR 0002).
 */
export function EditCardShell({
  icon: Icon,
  title,
  hint,
  className,
  variant = "card",
  children,
}: {
  icon: ElementType;
  title: string;
  /** Grey helper line under the header (e.g. why a field is read-only). */
  hint?: string;
  /**
   * Override the card padding — for a card sitting beside an `InfoGridCard`
   * in the same row, whose 16px inset the 12px default would break alignment
   * with (the broker page's Address / Billing pair).
   */
  className?: string;
  /**
   * `"panel"` puts the title on a grey strip inside a bordered frame — the
   * edit-mode twin of `InfoGridPanel` (Figma 2920:74792).
   */
  variant?: "card" | "panel";
  children: ReactNode;
}) {
  if (variant === "panel") {
    return (
      <section className={cn("flex flex-col bg-surface p-3", className)}>
        <div className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
          <div className="flex min-h-[46px] items-center gap-2 bg-surface-card px-3 py-1">
            <Icon className="size-5 shrink-0 text-label" aria-hidden="true" />
            <h3 className="truncate text-base/[22px] font-semibold text-label">{title}</h3>
          </div>
          <div className="flex flex-col gap-3 p-3">
            {hint ? <p className="text-sm/5 font-medium text-label-tertiary">{hint}</p> : null}
            <div className="flex flex-col gap-1.5">{children}</div>
          </div>
        </div>
      </section>
    );
  }

  return (
    // 12px all around, matching the view-mode cards (Figma 1729:124211).
    <section className={cn("flex flex-col gap-3 bg-surface p-3", className)}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-surface-tertiary">
          <Icon className="size-5 text-label" />
        </span>
        <h3 className="text-lg/6 font-semibold text-label">{title}</h3>
      </div>
      {hint ? <p className="text-sm/5 font-medium text-label-tertiary">{hint}</p> : null}
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  );
}
