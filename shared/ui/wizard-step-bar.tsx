"use client";

import { cn } from "@/shared/lib/cn";

/**
 * Depth of the arrow head between a reached step and the one after it, in px.
 * The segments sit in a 2px-gapped row; a reached segment reaches this far past
 * its own track and its follower carves the matching notch out of its left
 * edge, so the 2px seam reads as a chevron rather than a straight rule.
 * Boundaries between two unreached steps stay straight (Figma 1296:94089).
 */
const ARROW = 13;

/** Corners of one segment, clockwise from the top-left. */
const clipFor = (notch: boolean, arrow: boolean): string | undefined => {
  if (!notch && !arrow) return undefined;
  return `polygon(${[
    "0 0",
    ...(arrow
      ? [`calc(100% - ${ARROW}px) 0`, "100% 50%", `calc(100% - ${ARROW}px) 100%`]
      : ["100% 0", "100% 100%"]),
    "0 100%",
    ...(notch ? [`${ARROW}px 50%`] : []),
  ].join(", ")})`;
};

export type WizardStep = {
  key: string;
  label: string;
  /** Hover text and accessible name, when the label alone isn't enough ("Investigation, skipped"). */
  title?: string;
};

export interface WizardStepBarProps {
  /** The wizard's steps, in order — same array the wizard navigates by. */
  steps: readonly WizardStep[];
  /** `key` of the step being filled in now. */
  current: string;
  /** Names the rail for screen readers, e.g. "Add truck progress". */
  label: string;
  /** Makes each segment a button (the claim page opens that stage's tasks). */
  onStepClick?: (key: string) => void;
  /**
   * 15px of air on both sides of every label instead of 12px, so a long one
   * (cut to "…") stays clear of the notch on its left while a short one stays
   * centred — the claim's stages, whose names the company writes. Off for the
   * wizards, whose labels in narrow dialogs need the width.
   */
  clearNotches?: boolean;
  className?: string;
}

/**
 * A wizard's progress rail: one pill split into a segment per step. Every step
 * up to and including the current one is solid — they have been filled in — and
 * each of those ends in the chevron; the steps still ahead share the disabled
 * tint. In a wizard it is purely indicative: steps are reached through Next,
 * not by clicking here, because each one typically gates on the previous one
 * having created its record. `onStepClick` makes the segments buttons for a
 * page that browses its steps (the claim's stages, Figma 5874:93277).
 *
 * Used by the Add-driver (Figma 1246:81985) and Add-truck (1686:121777)
 * wizards and the claim page.
 */
export function WizardStepBar({
  steps,
  current,
  label,
  onStepClick,
  clearNotches = false,
  className,
}: WizardStepBarProps) {
  const activeIndex = Math.max(
    0,
    steps.findIndex((step) => step.key === current),
  );
  const lastIndex = steps.length - 1;

  return (
    <ol
      // The pill is rounded by the container, not the segments: a segment's
      // clip-path would square off any radius of its own.
      className={cn(
        "flex h-8 w-full max-w-[708px] items-stretch gap-[2px] overflow-hidden rounded-full",
        className,
      )}
      aria-label={label}
    >
      {steps.map((step, index) => {
        const isReached = index <= activeIndex;
        // The final segment's point would poke at the pill's rounded end.
        const hasArrow = isReached && index < lastIndex;
        const hasNotch = index > 0 && index - 1 <= activeIndex;
        const padX = clearNotches ? "px-3.75" : "px-3";

        return (
          <li
            key={step.key}
            aria-current={index === activeIndex ? "step" : undefined}
            style={{
              clipPath: clipFor(hasNotch, hasArrow),
              // Let the arrow head overhang into the follower's track instead of
              // stealing width from the label.
              marginRight: hasArrow ? -ARROW : undefined,
            }}
            title={step.title}
            className={cn(
              "flex min-w-0 flex-1 items-center justify-center text-sm font-medium text-white",
              !onStepClick && padX,
              isReached ? "bg-primary" : "bg-primary-disabled",
            )}
          >
            {onStepClick ? (
              <button
                type="button"
                aria-label={step.title}
                onClick={() => onStepClick(step.key)}
                // The clip-path would cut an outer ring: focus underlines the label.
                className={cn(
                  "flex size-full min-w-0 cursor-pointer items-center justify-center underline-offset-4 outline-none hover:underline focus-visible:underline",
                  padX,
                )}
              >
                <span className="truncate">{step.label}</span>
              </button>
            ) : (
              <span className="truncate">{step.label}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
