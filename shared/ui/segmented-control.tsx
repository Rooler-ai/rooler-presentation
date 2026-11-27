"use client";

import { Fragment, useId } from "react";
import { motion } from "motion/react";

import { cn } from "@/shared/lib/cn";

/**
 * Segmented pill control (Figma design-refresh "TapBar", node 211:8927/8929):
 * a rounded track, the active segment lifted onto a white `bg-surface` pill with
 * a soft shadow, hairline dividers between segments. Use for a small,
 * mutually-exclusive filter (e.g. All / Income / Expense) where a dropdown would
 * be heavier than the 2–4 choices warrant.
 *
 * The active pill slides between segments (shared-layout `motion.span`, the
 * Notes/Activity tabs canon).
 */
export interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
}

/**
 * `sm` (default) is the 36px toolbar size, so the control lines up with the
 * search box and icon buttons beside it. `md` is the 40px panel size the
 * design uses when the control heads a panel of its own (Figma 1315:98198) —
 * wider segments, a rounder track, and the card surface behind them.
 */
export type SegmentedControlSize = "xs" | "sm" | "md";

const SIZES: Record<SegmentedControlSize, { track: string; segment: string; pill: string }> = {
  /* 32px — the height map chrome is built on (readout pills, the provider
     badge), so a control dropped onto a map sits level with them instead of
     out-weighing them. Narrower segments and the smaller type to match. */
  xs: {
    track: "h-8 gap-0.5 rounded-[10px] bg-surface-secondary",
    segment: "h-6 min-w-[64px] rounded-[8px] px-2 text-xs",
    pill: "rounded-[8px]",
  },
  sm: {
    track: "h-9 gap-1 rounded-[10px] bg-surface-secondary",
    segment: "h-7 min-w-[80px] rounded-[8px] px-3 text-sm",
    pill: "rounded-[8px]",
  },
  md: {
    track: "h-10 gap-2 rounded-[14px] bg-surface-card",
    segment: "h-8 w-[100px] rounded-[10px] px-3 text-sm",
    pill: "rounded-[10px]",
  },
};

export interface SegmentedControlProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly SegmentedControlOption<T>[];
  size?: SegmentedControlSize;
  className?: string;
  /** Accessible name for the tablist (e.g. "Filter by direction"). */
  ariaLabel?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  size = "sm",
  className,
  ariaLabel,
}: SegmentedControlProps<T>) {
  const sizing = SIZES[size];
  const layoutId = useId();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn("inline-flex items-center border border-line p-1", sizing.track, className)}
    >
      {options.map((option, index) => {
        const isActive = option.value === value;
        return (
          <Fragment key={option.value}>
            {index > 0 && <span aria-hidden className="h-4 w-px shrink-0 bg-line" />}
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onValueChange(option.value)}
              className={cn(
                "relative flex cursor-pointer items-center justify-center whitespace-nowrap transition-colors",
                sizing.segment,
                isActive ? "text-label" : "text-label-secondary hover:text-label",
              )}
            >
              {isActive ? (
                <motion.span
                  layoutId={layoutId}
                  layoutDependency={value}
                  transition={{ duration: 0.14, ease: "easeOut" }}
                  className={cn("absolute inset-0 bg-surface shadow-sm", sizing.pill)}
                />
              ) : null}
              {/* The invisible bold twin holds the segment's width still while
                  the real label swaps medium ↔ semibold. */}
              <span
                className={cn(
                  "relative z-10 flex flex-col items-center",
                  isActive ? "font-semibold" : "font-medium",
                )}
              >
                {option.label}
                <span aria-hidden className="invisible h-0 overflow-hidden font-semibold">
                  {option.label}
                </span>
              </span>
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}
