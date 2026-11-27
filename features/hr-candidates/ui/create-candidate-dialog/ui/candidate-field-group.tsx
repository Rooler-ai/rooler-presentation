"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/** A labeled group of controls (a pill row, a checkbox) — the plain-label twin of the float-label fields. */
export function FieldGroup({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-label-secondary">
        {label}
        {hint ? <span className="text-label-tertiary"> · {hint}</span> : null}
      </span>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-accent-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Single-choice pills (44px tap targets) — Position, CDL, Years driving, Application link. */
export function PillRow({
  label,
  options,
  value,
  disabled,
  disabledOptions,
  onPick,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string | undefined;
  disabled?: boolean;
  /** Options greyed out and unpickable (e.g. "Text" before the consent box is checked). */
  disabledOptions?: ReadonlySet<string>;
  onPick: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value === option.value;
        const optionDisabled = disabled || disabledOptions?.has(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            disabled={optionDisabled}
            onClick={() => onPick(option.value)}
            className={cn(
              "min-h-11 max-w-full truncate rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-50 md:min-h-9",
              on
                ? "border-primary bg-primary/10 text-label"
                : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** A small uppercase caption over a group of fields (Figma's "WHO" / "FIT" / "TRACKING" labels). */
export function SectionCaption({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold tracking-wide text-label-tertiary uppercase">{children}</p>
  );
}
