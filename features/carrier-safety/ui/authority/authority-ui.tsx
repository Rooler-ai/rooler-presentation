"use client";

import { useState, type ComponentType, type ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

import type { EventTone } from "./authority-format";

/** Pill / dot colours per tone — design tokens only. */
export const TONE_PILL_CLASS: Record<EventTone | "warning", string> = {
  positive: "bg-accent-green/10 text-accent-green",
  negative: "bg-accent-red/10 text-accent-red",
  warning: "bg-accent-orange/10 text-accent-orange",
  neutral: "bg-surface-secondary text-label-secondary",
};

export const TONE_DOT_CLASS: Record<EventTone | "warning", string> = {
  positive: "bg-accent-green",
  negative: "bg-accent-red",
  warning: "bg-accent-orange",
  neutral: "bg-accent-violet",
};

export function TonePill({
  tone,
  children,
  className,
}: {
  tone: EventTone | "warning";
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] leading-none font-medium whitespace-nowrap",
        TONE_PILL_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A neutral bordered chip — DOT numbers, sources, form names. */
export function MetaChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-md border border-line bg-surface-secondary px-1.5 text-[11px] leading-none font-medium text-label-secondary",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** The section card: an uppercase icon header (activity_authority.png) over a body. */
export function SectionCard({
  title,
  icon: Icon,
  aside,
  children,
  className,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface", className)}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <Icon className="size-4 text-label-secondary" aria-hidden />
        <h3 className="text-xs font-semibold tracking-wide text-label-secondary uppercase">
          {title}
        </h3>
        {aside ? <div className="ml-auto flex items-center gap-2">{aside}</div> : null}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Plain empty line inside a card. */
export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-label-secondary">{children}</p>;
}

/** Renders the first `step` items, then a "Show N more" button. */
export function ShowMoreList<T>({
  items,
  step = 25,
  children,
  className,
}: {
  items: readonly T[];
  step?: number;
  children: (item: T, index: number) => ReactNode;
  className?: string;
}) {
  const [limit, setLimit] = useState(step);
  const rest = items.length - limit;
  return (
    <>
      <div className={className}>{items.slice(0, limit).map(children)}</div>
      {rest > 0 ? (
        <div className="pt-3">
          <Button type="button" variant="outline" size="sm" onClick={() => setLimit(limit + step)}>
            Show {Math.min(rest, step).toLocaleString("en-US")} more
          </Button>
        </div>
      ) : null}
    </>
  );
}

/** Label / value pair in a detail grid; the value is pre-formatted ("—" when unknown). */
export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-label-tertiary">{label}</dt>
      <dd className="truncate text-sm text-label">{value}</dd>
    </div>
  );
}
