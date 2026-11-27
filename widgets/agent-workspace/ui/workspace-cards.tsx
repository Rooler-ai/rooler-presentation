"use client";

import type { ReactNode } from "react";

import { ProviderMark } from "@/features/voice-assistants";
import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import type { PipelineLeg } from "../model/pipeline-estimates";
import { LEG_COLOR } from "../model/pipeline-legs";

/**
 * The workspace is a stack of these: a titled panel on `bg-surface` inside the
 * `bg-surface-secondary` pane.
 */
export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** Optional: a card whose description says it all renders no body at all,
      rather than an empty one the column gap would still space out. */
  children?: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={cn("flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3", className)}
    >
      <header className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-label">{title}</h3>
          {description ? (
            <p className="mt-0.5 text-sm text-label-secondary">{description}</p>
          ) : null}
        </div>
        {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
      </header>
      {children ? <div className={bodyClassName}>{children}</div> : null}
    </section>
  );
}

/**
 * One leg of the pipeline — transcriber / model / voice — as a READ-ONLY
 * summary: what is picked, who provides it, and the three figures that decide
 * the pick. Editing happens in the leg's drawer (the whole card is the
 * trigger), so the card can stay scannable instead of holding a form.
 *
 * A metric the catalog doesn't publish renders "—". Never a zero: only ~90 of
 * 233 LLMs carry metrics at all, and a fabricated 0 would read as "free" or
 * "instant".
 */
export interface PipelineMetric {
  caption: string;
  hint?: string;
  value: string | null;
}

/**
 * `HintedLabel` carries the same dotted-underline affordance but is locked to
 * an 11px uppercase caption, and it has other consumers — these boxes need the
 * 12px sentence-case one.
 */
function MetricCaption({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  const label = (
    <span
      className={cn(
        // `block` is what makes `truncate` bite: an inline span ignores
        // overflow, and "Intelligence" then spills out of its 1/3-width box.
        "block truncate text-xs font-medium text-label-secondary",
        hint && "cursor-help underline decoration-dotted decoration-from-font underline-offset-4",
      )}
    >
      {children}
    </span>
  );

  if (!hint) return label;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{label}</TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs font-normal">{hint}</TooltipContent>
    </Tooltip>
  );
}

export function ProviderCard({
  kicker,
  leg,
  title,
  badge,
  provider,
  metrics,
  isActive,
  onOpen,
  className,
}: {
  kicker: string;
  leg: PipelineLeg;
  /** The picked item's name; null renders the "nothing picked yet" state. */
  title: string | null;
  badge?: ReactNode;
  provider?: ReactNode;
  metrics: PipelineMetric[];
  isActive?: boolean;
  onOpen: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Edit ${kicker.toLowerCase()} settings`}
      className={cn(
        "flex cursor-pointer flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 text-left",
        "transition-[background-color,border-color,box-shadow] duration-150",
        // The house selection idiom: an outline can't shift the grid the way a
        // second border pixel would, and inset keeps it clear of children.
        "outline-2 -outline-offset-2 outline-transparent",
        // The card carries no edit glyph, so hover is the only thing telling a
        // dispatcher it opens — it has to be a visible step, not the one-hex
        // nudge from #f8f8f8 to #f9f9f9 that reads as nothing.
        isActive
          ? LEG_COLOR[leg].tint
          : "hover:border-label-quaternary hover:bg-surface-tertiary hover:shadow-[0_0_8px_0_rgba(94,92,92,0.18)]",
        // The selection outline eats the default focus ring; keyboard users
        // still need to see where they are.
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        className,
      )}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-lg font-semibold text-label">
              {title ?? <span className="font-normal text-label-tertiary">Not set</span>}
            </span>
            {badge}
          </div>
          {provider ? (
            <div className="flex min-w-0 items-center gap-1.5">
              {typeof provider === "string" ? (
                <ProviderMark label={provider} className="size-5 rounded-full" />
              ) : null}
              <span className="truncate text-sm font-medium text-label-secondary">{provider}</span>
            </div>
          ) : null}
        </div>

        <OutlineStatusBadge
          label={kicker}
          className={cn("shrink-0 rounded-[10px] px-2", LEG_COLOR[leg].text)}
        />
      </div>

      <div className="border-t border-line" />

      <dl className="grid grid-cols-3 gap-1">
        {metrics.map((metric) => (
          <div
            key={metric.caption}
            className="flex min-w-0 flex-col rounded-xl border border-line bg-surface px-2 py-1.5"
          >
            <dt className="min-w-0">
              <MetricCaption hint={metric.hint}>{metric.caption}</MetricCaption>
            </dt>
            <dd className="truncate text-xs font-semibold tabular-nums text-label">
              {metric.value ?? <span className="text-label-tertiary">—</span>}
            </dd>
          </div>
        ))}
      </dl>
    </button>
  );
}
