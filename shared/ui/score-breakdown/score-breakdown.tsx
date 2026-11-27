"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/components/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconChevronRight } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui/scoped-link";

import { formatSignedPoints } from "./lib";
import type {
  ScoreBand,
  ScoreBreakdownItem,
  ScoreBreakdownProjection,
  ScoreBreakdownSource,
  ScoreBreakdownView,
} from "./model";
import { ScoreHistorySparkline } from "./score-history-sparkline";

/** The score's colour by its band; primary while there is none (the hiring score). */
export const SCORE_BAND_TEXT: Record<ScoreBand, string> = {
  green: "text-accent-green",
  amber: "text-accent-orange",
  red: "text-accent-red",
};

/** The band word's chip: the band's colour on its own wash. */
const SCORE_BAND_CHIP: Record<ScoreBand, string> = {
  green: "bg-accent-green/10 text-accent-green",
  amber: "bg-accent-orange/10 text-accent-orange",
  red: "bg-accent-red/10 text-accent-red",
};

/** The kept part of the 100-point bar. */
const SCORE_BAND_FILL: Record<ScoreBand, string> = {
  green: "bg-accent-green",
  amber: "bg-accent-orange",
  red: "bg-accent-red",
};

const bandText = (band: ScoreBand | null) => (band ? SCORE_BAND_TEXT[band] : "text-primary");
const bandChip = (band: ScoreBand | null) =>
  band ? SCORE_BAND_CHIP[band] : "bg-primary/10 text-primary";
const bandFill = (band: ScoreBand | null) => (band ? SCORE_BAND_FILL[band] : "bg-primary");

const clamp = (score: number) => Math.min(100, Math.max(0, score));

/** One decimal at most, no trailing ".0". */
const points = (value: number) => String(Math.round(value * 10) / 10);

/** Lost points drawn as a hatch in the text colour, so one class works in every band and theme. */
const HATCH = {
  backgroundImage: "repeating-linear-gradient(135deg, currentColor 0 1.5px, transparent 1.5px 5px)",
} as const;

/** The small title over a part of the breakdown. */
const PART_TITLE = "text-sm/5 font-semibold text-label";

/**
 * The head: the title (a tag such as "Beta" beside it) over the score — 40px
 * in its band's colour, the band word on a chip, a flag such as "Partial"
 * with its explanation on hover — and a quiet subtitle. Without a score the
 * pending label stands in its place, in secondary. `aside` sits on the right
 * (the 12-month history). Under it, in a quiet box, why there is no score.
 */
function ScoreHead({ view, aside }: { view: ScoreBreakdownView; aside?: ReactNode }) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="flex items-center gap-1.5 text-sm/5 font-medium text-label-secondary">
            {view.title}
            {view.badge ? (
              <Badge variant="outline" className="border-line text-label-secondary">
                {view.badge}
              </Badge>
            ) : null}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {view.score === null ? (
              <p className="text-xl/8 font-semibold text-label-secondary">{view.pendingLabel}</p>
            ) : (
              <>
                <p
                  className={cn(
                    "text-[40px]/10 font-semibold tracking-tight tabular-nums",
                    bandText(view.band),
                  )}
                >
                  {Math.round(view.score)}
                  <span className="text-xl/7 font-medium tracking-normal">%</span>
                </p>
                {view.rating ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs/4 font-semibold",
                      bandChip(view.band),
                    )}
                  >
                    {view.rating}
                  </span>
                ) : null}
              </>
            )}
            {view.scoreNote ? (
              view.scoreNoteDetail ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="cursor-help text-xs/4 font-medium text-label-secondary underline decoration-dotted">
                      {view.scoreNote}
                      <span className="sr-only">. {view.scoreNoteDetail}</span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-64 text-xs/4.5">
                    {view.scoreNoteDetail}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <span className="text-xs/4 font-medium text-label-secondary">{view.scoreNote}</span>
              )
            ) : null}
          </div>
          {view.subtitle ? (
            <p className="text-xs/4 font-medium text-label-secondary">{view.subtitle}</p>
          ) : null}
        </div>
        {aside}
      </div>
      {view.reason ? (
        <p className="rounded-lg bg-surface-secondary px-3 py-2 text-xs/4.5 font-medium text-label-secondary">
          {view.reason}
        </p>
      ) : null}
    </>
  );
}

/**
 * Where the 100 points went, in one bar: the part the score keeps, in its
 * band's colour, then a hatched piece per source for the points it costs —
 * so 87 reads as 100 − 7.1 − 5.9 before the rows under it say which is which.
 * Drawn only for a score whose every source in use says what it costs
 * (`lost`); the hiring score, which doesn't, gets none.
 */
function ScorePointsBar({ view }: { view: ScoreBreakdownView }) {
  if (view.score === null) return null;
  const used = view.sources.filter((source) => source.used);
  if (used.length === 0 || used.some((source) => source.lost === null)) return null;
  const losses = used.filter((source) => (source.lost ?? 0) > 0);
  const lost = losses.reduce((sum, source) => sum + (source.lost ?? 0), 0);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex h-2.5 gap-0.5" aria-hidden="true">
        <span
          className={cn("rounded-full", bandFill(view.band))}
          style={{ flexGrow: clamp(view.score), flexBasis: 0, minWidth: view.score > 0 ? 4 : 0 }}
        />
        {losses.map((source) => (
          <span
            key={source.key}
            title={`${source.label}: ${formatSignedPoints(-(source.lost ?? 0))} pts`}
            className="rounded-full bg-surface-tertiary text-label-tertiary"
            style={{ ...HATCH, flexGrow: source.lost ?? 0, flexBasis: 0, minWidth: 4 }}
          />
        ))}
      </div>
      <p className="flex justify-between gap-3 text-xs/4 font-medium text-label-secondary tabular-nums">
        <span>{points(clamp(view.score))} of 100 points kept</span>
        <span>{lost > 0 ? `${points(lost)} lost` : "Nothing lost"}</span>
      </p>
    </div>
  );
}

/**
 * The sources, a row each, parted by rules: the name and its own score; a
 * thin track filled up to that score; then its weight now with its detail
 * line and, on the right, the points it costs ("-8.4 pts") or — without
 * `lost` — what it adds at its weight ("adds 51.6 pts"). A source without
 * data reads "—" with why (or "No data yet"), no weight and no track.
 */
function ScoreSources({ sources }: { sources: ScoreBreakdownSource[] }) {
  if (sources.length === 0) return null;

  return (
    <section className="flex flex-col">
      <h3 className={PART_TITLE}>Sources</h3>
      <ul aria-label="Score by source" className="flex flex-col divide-y divide-line">
        {sources.map((source) => {
          const weight = source.weight === null ? null : Math.round(source.weight);
          const adds =
            source.score === null || source.weight === null
              ? null
              : ((clamp(source.score) * source.weight) / 100).toFixed(1);
          return (
            <li key={source.key} className="flex flex-col gap-1.5 py-2.5 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className={cn(
                    "min-w-0 text-sm/5 font-medium",
                    source.used ? "text-label" : "text-label-secondary",
                  )}
                >
                  {source.label}
                </span>
                <span
                  className={cn(
                    "shrink-0 text-sm/5 font-semibold tabular-nums",
                    source.score === null ? "text-label-tertiary" : "text-label",
                  )}
                >
                  {source.score === null ? "—" : Math.round(source.score)}
                </span>
              </div>
              {source.used ? (
                <span
                  className="h-1 overflow-hidden rounded-full bg-surface-tertiary"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-label-secondary"
                    style={{ width: `${clamp(source.score ?? 0)}%` }}
                  />
                </span>
              ) : null}
              <div className="flex items-start justify-between gap-3 text-xs/4 font-medium text-label-secondary">
                <span className="min-w-0">
                  {[weight === null ? null : `${weight}% of the score`, source.detail]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {source.used ? (
                  <span className="shrink-0 tabular-nums">
                    {source.lost !== null ? (
                      source.lost > 0 ? (
                        <>
                          <span className="text-accent-red">
                            {formatSignedPoints(-source.lost)} pts
                          </span>
                          <span className="sr-only"> lost to {source.label}</span>
                        </>
                      ) : (
                        "Nothing lost"
                      )
                    ) : adds !== null ? (
                      <>
                        adds {adds} pts
                        <span className="sr-only">
                          {" "}
                          ({source.label} adds {adds} points at {weight}% weight)
                        </span>
                      </>
                    ) : (
                      "No data yet"
                    )}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Up to this many rows "Pulling it down" starts open. */
const OPEN_UP_TO = 5;

function PullingDownRow({ item }: { item: ScoreBreakdownItem }) {
  const text = (
    <span className="min-w-0">
      <span className={cn("text-label", item.href && "underline-offset-2 group-hover:underline")}>
        {item.text}
      </span>
      {item.meta ? <span className="text-label-secondary"> • {item.meta}</span> : null}
    </span>
  );
  return (
    <li className="flex items-start justify-between gap-3">
      {item.href ? (
        <ScopedLink href={item.href} className="group min-w-0 outline-none focus-visible:underline">
          {text}
        </ScopedLink>
      ) : (
        text
      )}
      {item.points !== null ? (
        <span className="shrink-0 text-accent-red tabular-nums">
          {item.points.toFixed(1)}
          <span className="sr-only"> points</span>
        </span>
      ) : null}
    </li>
  );
}

/**
 * "Pulling it down": a row per item — what happened (a link when it has a
 * page), its source or date in secondary, the points it cost in red when the
 * score gives them. The title folds the list (open up to 5 rows), with the
 * count and the total; a long list scrolls inside. Under it what the user
 * can't see ("2 more at another company"). Nothing when nothing pulls it down.
 */
function ScorePullingDown({ items, hidden }: { items: ScoreBreakdownItem[]; hidden: string[] }) {
  const [open, setOpen] = useState(items.length <= OPEN_UP_TO);
  if (items.length === 0 && hidden.length === 0) return null;
  const withPoints = items.filter((item) => item.points !== null);
  const total = withPoints.reduce((sum, item) => sum + (item.points ?? 0), 0);

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section className="flex flex-col gap-1.5">
        <h3>
          <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="flex items-baseline gap-1.5">
              <span className={PART_TITLE}>Pulling it down</span>
              <span className="text-xs/4.5 font-medium text-label-secondary tabular-nums">
                {items.length}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              {withPoints.length > 0 ? (
                <span className="text-xs/4.5 font-medium text-accent-red tabular-nums">
                  {total.toFixed(1)}
                  <span className="sr-only"> points in all</span>
                </span>
              ) : null}
              <IconChevronRight
                className={cn(
                  "size-4 shrink-0 text-label-secondary transition-transform",
                  open && "rotate-90",
                )}
                aria-hidden="true"
              />
            </span>
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent>
          <ul className="flex max-h-54 flex-col gap-1 overflow-y-auto pr-1 text-xs/4.5 font-medium">
            {items.map((item) => (
              <PullingDownRow key={item.id} item={item} />
            ))}
            {hidden.map((line) => (
              <li key={line} className="text-label-tertiary">
                {line}
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

/** "If nothing new happens": each step's change on a chip ("+3 in 30 days"). Nothing without a step. */
function ScoreProjection({ steps }: { steps: ScoreBreakdownProjection[] }) {
  if (steps.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={PART_TITLE}>If nothing new happens</h3>
      <ul className="flex flex-wrap gap-1.5 text-xs/4 font-medium tabular-nums">
        {steps.map((step) => (
          <li
            key={step.days}
            className={cn(
              "rounded-full px-2 py-1",
              step.change > 0
                ? "bg-accent-green/10 text-accent-green"
                : step.change < 0
                  ? "bg-accent-red/10 text-accent-red"
                  : "bg-surface-secondary text-label-secondary",
            )}
          >
            {step.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * "How this score is counted": the closing notes, folded — they explain the
 * rules, not this driver or truck, so they wait for whoever asks.
 */
function ScoreNotes({ notes }: { notes: string[] }) {
  const [open, setOpen] = useState(false);
  if (notes.length === 0) return null;
  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section className="flex flex-col gap-1.5 border-t border-line pt-3">
        <h3>
          <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md text-left text-xs/4.5 font-medium text-label-secondary outline-none hover:text-label focus-visible:ring-2 focus-visible:ring-primary">
            How this score is counted
            <IconChevronRight
              className={cn("size-4 shrink-0 transition-transform", open && "rotate-90")}
              aria-hidden="true"
            />
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent>
          <ul className="flex flex-col gap-1.5 text-xs/4.5 font-medium text-label-secondary">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

/**
 * A score's part of the card when there is nothing to break down — it failed
 * to load, or it doesn't apply here: the title, `--`, and one line saying why.
 */
export function ScoreUnavailable({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm/5 font-medium text-label-secondary">{title}</h2>
        <p className="text-xl/8 font-semibold text-label-secondary">--</p>
      </div>
      <p className="rounded-lg bg-surface-secondary px-3 py-2 text-xs/4.5 font-medium text-label-secondary">
        {text}
      </p>
    </div>
  );
}

export interface ScoreBreakdownProps {
  view: ScoreBreakdownView;
  /** Under the reason, before the sources (the hiring score's "Waiting on"). */
  beforeSources?: ReactNode;
  /** Leave the 12-month history out (a score that has none, the hiring score). */
  hideHistory?: boolean;
}

/**
 * One score explained (handoff "Rules for every score screen"), top to bottom
 * in the order a reader asks: what is it (the head: the score or its pending
 * label, the band, the last 12 months beside it, why there is none), where
 * the points went (one 100-point bar), which source cost what, what exactly
 * pulls it down, what happens if nothing new does, and — folded — how the
 * score is counted. Presentational: each score's entity maps its read onto a
 * `ScoreBreakdownView`. Sits in a `ScorePill`'s hover card, or anywhere else.
 */
export function ScoreBreakdown({ view, beforeSources, hideHistory }: ScoreBreakdownProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <ScoreHead
          view={view}
          aside={hideHistory ? null : <ScoreHistorySparkline points={view.history} />}
        />
        <ScorePointsBar view={view} />
      </div>
      {beforeSources}
      <ScoreSources sources={view.sources} />
      <ScorePullingDown items={view.pullingDown} hidden={view.pullingDownHidden} />
      <ScoreProjection steps={view.projection} />
      <ScoreNotes notes={view.notes} />
    </div>
  );
}
