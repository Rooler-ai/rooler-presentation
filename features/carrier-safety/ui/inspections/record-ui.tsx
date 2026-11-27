"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { IconChevronDown, IconChevronLeft, IconChevronRight } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { pageRangeLabel, type PillTone } from "./format";

/**
 * Small building blocks the three record sections share (inspections,
 * crashes, violation categories): the status pill, a state chip, headline
 * tiles, a prev/next pager and the expandable record card.
 */

const TONE_CLASSES: Record<PillTone, string> = {
  clean: "bg-accent-green/10 text-accent-green",
  warning: "bg-accent-orange/10 text-accent-orange",
  danger: "bg-accent-red/10 text-accent-red",
  unknown: "bg-surface-secondary text-label-tertiary",
};

export function TonePill({
  tone,
  children,
  className,
}: {
  tone: PillTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** The grey report-state chip ("MO") at the start of a row. */
export function StateChip({ state }: { state: string | null | undefined }) {
  return (
    <span className="inline-flex h-6 min-w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-secondary px-2 text-xs font-medium text-label-secondary">
      {state?.trim() || "—"}
    </span>
  );
}

export interface StatTileItem {
  label: string;
  value: string;
  /** Colours the figure: `danger` for OOS, `warning` for violations. */
  tone?: PillTone;
}

const TILE_VALUE_TONE: Record<PillTone, string> = {
  clean: "text-label",
  warning: "text-accent-orange",
  danger: "text-accent-red",
  unknown: "text-label-tertiary",
};

/** A row of headline tiles — always fed from the response's `summary`. */
export function StatTiles({ items, className }: { items: StatTileItem[]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6", className)}>
      {items.map((item) => (
        <div
          key={item.label}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-center"
        >
          <span
            className={cn(
              "text-xl font-medium tabular-nums",
              TILE_VALUE_TONE[item.tone ?? "clean"],
            )}
          >
            {item.value}
          </span>
          <span className="text-xs text-label-secondary">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

/** "1–25 of 22,085" with prev / next. Renders nothing when everything fits on one page. */
export function RecordPager({
  offset,
  limit,
  count,
  total,
  onOffsetChange,
  busy = false,
}: {
  offset: number;
  limit: number;
  /** Rows on this page. */
  count: number;
  total: number;
  onOffsetChange: (offset: number) => void;
  busy?: boolean;
}) {
  if (total <= limit && offset === 0) return null;
  const hasPrev = offset > 0;
  // The backend caps offset at 10,000.
  const hasNext = offset + count < total && offset + limit <= 10_000;
  return (
    <div className="flex items-center justify-end gap-2 text-sm text-label-secondary">
      <span className="tabular-nums">{pageRangeLabel(offset, count, total)}</span>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Previous page"
        disabled={!hasPrev || busy}
        onClick={() => onOffsetChange(Math.max(0, offset - limit))}
      >
        <IconChevronLeft className="size-4" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Next page"
        disabled={!hasNext || busy}
        onClick={() => onOffsetChange(offset + limit)}
      >
        <IconChevronRight className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

/**
 * One record as a card: a one-line summary that expands into its detail. The
 * detail is rendered from the row's own data only when open.
 */
export function RecordCard({
  summary,
  children,
  label,
}: {
  summary: ReactNode;
  children: ReactNode;
  /** Accessible name of the toggle. */
  label: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "rounded-xl border border-line bg-surface transition-colors",
        open && "bg-surface-secondary/40",
      )}
    >
      <CollapsibleTrigger
        aria-label={label}
        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
          {summary}
        </div>
        <IconChevronDown
          className={cn(
            "size-4 shrink-0 text-label-tertiary transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-line px-4 py-4">
        {open ? children : null}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** A labelled detail heading ("Inspection information") with an icon and a hairline. */
export function DetailHeading({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h4 className="flex items-center gap-2 border-b border-line pb-1.5 text-xs font-medium tracking-wide text-label-secondary uppercase">
      {icon}
      {children}
    </h4>
  );
}

/** Two-column "LABEL / value" grid used in the expanded detail. */
export function DetailGrid({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-[11px] tracking-wide text-label-tertiary uppercase">{item.label}</dt>
          <dd className="text-sm break-words text-label">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Calm empty line for a list with nothing in it. */
export function EmptyRecords({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-center text-sm text-label-secondary">
      {children}
    </p>
  );
}
