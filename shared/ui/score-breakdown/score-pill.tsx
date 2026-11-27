"use client";

import { useState, type ReactNode } from "react";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/shared/ui/components/hover-card";
import { PillTabs } from "@/shared/ui/pill-tabs";
import { Skeleton } from "@/shared/ui/components/skeleton";

const clampPercent = (score: number) => Math.min(100, Math.max(0, Math.round(score)));

/** A second score the pill carries after a rule, in short ("Behavior 82", "Unit --"). */
export interface ScorePillSecondary {
  /** The short name in the pill ("Behavior"). */
  label: string;
  /** Its full name for a reader ("Behavioral score"). */
  title: string;
  score: number | null;
}

export interface ScorePillProps {
  /** The main score's name for a reader ("Safety score"). */
  title: string;
  /** 0–100; null while there is no score yet. */
  score: number | null;
  /** The band word, for a reader ("Good"). */
  rating?: string | null;
  /** The quiet pill text while `score` is null ("No score yet", "--"). */
  pendingLabel: string;
  /** A second score after a rule; null / absent for a one-score pill. */
  secondary?: ScorePillSecondary | null;
  /** The hover card's body: a `ScoreBreakdown`, or `ScoreCardTabs` for two scores. */
  children: ReactNode;
}

/**
 * A header's score (Figma 5562:81896): a 36px outline pill, 10px radius — the
 * score in primary (14/20 medium) beside a 100×12 track filled up to it, or
 * the pending label in secondary without the track; a second score, when
 * given, after a 12px rule in short ("Behavior 82", `--` without one).
 * Hovering or focusing it opens the hover card (Figma 5562:82538) under its
 * right edge, 8px down; a click toggles it, for touch. The card never
 * outgrows the room on screen: what doesn't fit scrolls inside.
 */
export function ScorePill({
  title,
  score,
  rating,
  pendingLabel,
  secondary,
  children,
}: ScorePillProps) {
  const [open, setOpen] = useState(false);
  const percent = score === null ? null : clampPercent(score);
  const secondaryScore =
    secondary && secondary.score !== null ? clampPercent(secondary.score) : null;

  const mainLabel =
    percent === null
      ? `${title}: ${pendingLabel}`
      : `${title}: ${percent}%${rating ? `, ${rating}` : ""}`;
  const secondaryLabel = secondary
    ? `${secondary.title}: ${secondaryScore === null ? "no score" : `${secondaryScore}%`}`
    : null;

  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={secondaryLabel ? `${mainLabel}. ${secondaryLabel}` : mainLabel}
          aria-expanded={open}
          className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {percent === null ? (
            <span className="text-sm/5 font-medium text-label-secondary" aria-hidden="true">
              {pendingLabel}
            </span>
          ) : (
            <>
              <span className="text-sm/5 font-medium text-primary" aria-hidden="true">
                {percent}%
              </span>
              <span
                className="h-3 w-25 overflow-hidden rounded-xl bg-surface-tertiary"
                aria-hidden="true"
              >
                <span
                  className="block h-full rounded-xl bg-primary"
                  style={{ width: `${percent}%` }}
                />
              </span>
            </>
          )}
          {secondary ? (
            <>
              <span className="h-3 w-px bg-line" aria-hidden="true" />
              <span className="text-sm/5 font-medium text-label-secondary" aria-hidden="true">
                {secondary.label}{" "}
                <span className={secondaryScore === null ? undefined : "text-label"}>
                  {secondaryScore === null ? "--" : secondaryScore}
                </span>
              </span>
            </>
          ) : null}
        </button>
      </HoverCardTrigger>
      <HoverCardContent
        align="end"
        sideOffset={8}
        collisionPadding={8}
        className="max-h-(--radix-hover-card-content-available-height) w-100 overflow-y-auto rounded-2xl border-0 bg-surface p-4 text-label shadow-[0px_0px_24px_0px_rgba(171,164,164,0.32)]"
      >
        {children}
      </HoverCardContent>
    </HoverCard>
  );
}

/** The pill's place while its score loads — 36px tall, its usual width — so the header doesn't jump. */
export function ScorePillSkeleton() {
  return <Skeleton aria-hidden className="h-9 w-[154px] shrink-0 rounded-[10px]" />;
}

/** One score's tab in a card that holds several. */
export interface ScoreCardTab {
  key: string;
  /** The score's short name on its tab ("Safety"). */
  label: string;
  /** 0–100 beside the name; null reads `--`. */
  score: number | null;
  /** The score's part of the card (a `ScoreBreakdown`, a skeleton, `ScoreUnavailable`). */
  content: ReactNode;
}

/**
 * Several scores in one card, one at a time: a switcher across the top
 * ("Safety 87" | "Behavior --") and the chosen score's breakdown under it —
 * two breakdowns stacked made a card twice the height of the screen. The
 * first tab opens. One tab draws no switcher, just its content; none, nothing.
 */
export function ScoreCardTabs({ tabs }: { tabs: ScoreCardTab[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const active = tabs.find((tab) => tab.key === chosen) ?? tabs[0];
  if (!active) return null;
  if (tabs.length === 1) return <>{active.content}</>;

  return (
    <div className="flex flex-col gap-4">
      <PillTabs
        ariaLabel="Scores"
        className="flex"
        itemClassName="flex-1 justify-center"
        items={tabs.map((tab) => ({
          value: tab.key,
          label: `${tab.label} ${tab.score === null ? "--" : clampPercent(tab.score)}`,
        }))}
        value={active.key}
        onChange={setChosen}
      />
      <div role="tabpanel" aria-label={active.label}>
        {active.content}
      </div>
    </div>
  );
}
