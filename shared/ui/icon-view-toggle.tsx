"use client";

import { Fragment, memo, type ComponentType } from "react";

import { cn } from "@/shared/lib/cn";

/** The active segment's lift — the design-refresh segmented controls' shadow (pill tabs, etc.). */
const ACTIVE_SEGMENT = "bg-surface shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]";

export interface IconViewToggleOption<V extends string> {
  value: V;
  /** The button's accessible name and tooltip ("Table view"). */
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export interface IconViewToggleProps<V extends string> {
  /** The group's accessible name ("Candidates view"). */
  ariaLabel: string;
  value: V;
  onChange: (next: V) => void;
  options: readonly IconViewToggleOption<V>[];
  className?: string;
}

/**
 * An icon-only view switch — Table | Kanban (Figma 6949:112793), first in
 * HR › Candidates. Memoized: with a stable `onChange` it doesn't re-render
 * while a kanban drags.
 */
function IconViewToggleImpl<V extends string>({
  ariaLabel,
  value,
  onChange,
  options,
  className,
}: IconViewToggleProps<V>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-[14px] border border-line bg-surface-card p-1",
        className,
      )}
    >
      {options.map((option, index) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <Fragment key={option.value}>
            {index > 0 ? <span aria-hidden className="h-4 w-px bg-line" /> : null}
            <button
              type="button"
              className={cn(
                "inline-flex size-8 cursor-pointer items-center justify-center rounded-[10px] text-label-secondary transition-colors hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                active && cn(ACTIVE_SEGMENT, "text-label"),
              )}
              aria-pressed={active}
              aria-label={option.label}
              title={option.label}
              onClick={() => onChange(option.value)}
            >
              <Icon className="size-5" />
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}

export const IconViewToggle = memo(IconViewToggleImpl) as typeof IconViewToggleImpl;
