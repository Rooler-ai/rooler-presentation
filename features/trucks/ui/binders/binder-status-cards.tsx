"use client";

import type { BinderCards } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconCheckCircle } from "@/shared/ui/icons";

import { binderCardCount, binderCardCountClass } from "../../lib/binders-list";
import { BINDER_LIST_FILTERS, type BinderListFilter } from "../../model/binder";

export interface BinderStatusCardsProps {
  /** Undefined while loading or after a failed load — the figures read "–", never a misleading 0. */
  cards: BinderCards | undefined;
  value: BinderListFilter;
  onChange: (value: BinderListFilter) => void;
}

/**
 * The Binders list's four count cards — All trucks / Gaps / Expiring / Complete
 * — which are also its filter (one pressed at a time). The selected card is
 * tinted, ringed and checked, so it reads without relying on colour alone.
 */
export function BinderStatusCards({ cards, value, onChange }: BinderStatusCardsProps) {
  return (
    <div
      role="group"
      aria-label="Binder status"
      className="grid shrink-0 grid-cols-2 gap-2 py-3 lg:grid-cols-4"
    >
      {BINDER_LIST_FILTERS.map((filter) => {
        const selected = filter.value === value;
        const count = binderCardCount(cards, filter.value);
        const countClass = binderCardCountClass(filter.value, count);
        return (
          <button
            key={filter.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(filter.value)}
            className={cn(
              "relative flex min-w-0 cursor-pointer flex-col gap-1 rounded-2xl border px-3 py-3 text-left transition-colors",
              "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
              selected
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-line bg-surface hover:bg-surface-secondary",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "truncate text-sm/6 font-medium",
                  selected ? "text-label" : "text-label-secondary",
                )}
              >
                {filter.label}
              </span>
              {selected ? (
                <IconCheckCircle className="size-4 shrink-0 text-primary" aria-hidden />
              ) : null}
            </span>
            <span
              className={cn("text-2xl/8 font-semibold tabular-nums", countClass ?? "text-label")}
            >
              {cards ? count : "–"}
            </span>
            <span className="truncate text-xs/5 text-label-tertiary">{filter.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
