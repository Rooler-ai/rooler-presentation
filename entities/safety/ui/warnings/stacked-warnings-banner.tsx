"use client";

import type { Ref } from "react";

import { cn } from "@/shared/lib/cn";

import { WarningCardText, warningCardClass, type SafetyWarningItem } from "./warning-card";

/** How far each card behind the front one peeks out above it. */
const STACK_STEP_PX = 6;
/** At most two cards show behind the front one. */
const MAX_BEHIND = 2;

/** The banner's count: "1 notification", "5 notifications". */
const warningCountLabel = (count: number): string =>
  `${count} ${count === 1 ? "notification" : "notifications"}`;

export type StackedWarningsBannerProps = {
  /** Most urgent first; empty → nothing renders. */
  warnings: SafetyWarningItem[];
  /** Opens the dialog with every warning. */
  onOpen: () => void;
  /** The dialog is open — the front card's `aria-expanded`. */
  expanded?: boolean;
  /** The front card's button, where focus returns when the dialog closes. */
  buttonRef?: Ref<HTMLButtonElement>;
};

/**
 * The warnings banner (Figma 6982:124833 — first on the driver page), right
 * under a page header: the most urgent warning on the front card with
 * "N notifications" at its end, and up to two cards stacked behind it — the
 * next warnings, each in its own tone — whose top edges peek out 6px apart.
 * The front card opens the page's dialog. 12px of padding under it.
 */
export function StackedWarningsBanner({
  warnings,
  onOpen,
  expanded = false,
  buttonRef,
}: StackedWarningsBannerProps) {
  const [front, ...rest] = warnings;
  if (!front) return null;

  // Back-most first: the second warning sits right behind the front card, the third behind it.
  const behind = rest.slice(0, MAX_BEHIND).reverse();

  return (
    <section aria-label="Warnings" className="bg-surface px-3 pb-3">
      <div className="relative" style={{ paddingTop: behind.length * STACK_STEP_PX }}>
        {behind.map((warning, index) => (
          <div
            key={`${warning.key}-${index}`}
            aria-hidden
            className={cn(
              "absolute inset-x-0",
              warningCardClass(warning.tone),
              index > 0 && "shadow-warning-stack",
            )}
            // As tall as the front card: its top `index` steps down, its bottom as many steps
            // up from the front card's bottom as it sits behind it.
            style={{
              top: index * STACK_STEP_PX,
              bottom: (behind.length - index) * STACK_STEP_PX,
            }}
          />
        ))}
        <button
          ref={buttonRef}
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-expanded={expanded}
          className={cn(
            // 7px + the 1px border: Figma's 8px padding inside a 54px card.
            "relative flex w-full cursor-pointer items-center justify-between gap-4 py-[7px] pr-4 pl-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            warningCardClass(front.tone),
            behind.length > 0 && "shadow-warning-stack",
          )}
        >
          <WarningCardText warning={front} />
          <span className="shrink-0 text-sm/5 font-medium text-label">
            {warningCountLabel(warnings.length)}
          </span>
        </button>
      </div>
    </section>
  );
}
