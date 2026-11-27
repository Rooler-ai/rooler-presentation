"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import { stopKanbanDrag } from "../kanban-view";
import { LabelTag } from "../labels-chip";

/** A card's 24px chip — the reference chip's look (a fact, a count, a number). */
export const kanbanCardChipClass =
  "flex h-6 max-w-full min-w-0 items-center gap-1 rounded-lg border border-line px-1.5 text-sm font-medium text-label-secondary";

/** A fact chip past its date: red text on a red hairline. */
export const kanbanCardChipOverdueClass = "border-accent-red-disabled text-accent-red";

export interface KanbanCardShellProps {
  /** The card's title: the button a keyboard reaches (or a heading on a card that opens nothing). */
  title: ReactNode;
  /** The title button's accessible name, e.g. "Fix brakes. Open task". */
  titleLabel?: string;
  /** A tooltip on the title (a read-only card's longer text). */
  titleHint?: string;
  /** Beside the title, top right — a hover-only delete. Guard its presses from the drag. */
  titleAction?: ReactNode;
  /** Anywhere on the card opens it. Omitted → a card that opens nothing. */
  onOpen?: () => void;
  /** The chips under the title — what makes it urgent (due date, priority, scope). */
  facts?: ReactNode;
  /** Under the rule, the label chips row — `KanbanCardLabelTags` and any tag of the card's own. */
  labels?: ReactNode;
  /** Bottom row, left: the number / count chips. */
  footerStart?: ReactNode;
  /** Bottom row, right: the people (avatars, a picker trigger). */
  footerEnd?: ReactNode;
  /** Faded (an archived card). */
  dimmed?: boolean;
  className?: string;
}

/**
 * The anatomy of a design-refresh kanban card (Figma 2920:74083 — the company
 * task board's card): the title, a row of fact chips, a hairline, the labels by
 * name, then the number / count chips and the people. It fills the
 * `KanbanView` `refresh` card wrapper (padding pulled out to the wrapper's
 * edge, so the whole card is the click target). Every board card in the
 * refresh look is built from it so the boards can't drift.
 */
export function KanbanCardShell({
  title,
  titleLabel,
  titleHint,
  titleAction,
  onOpen,
  facts,
  labels,
  footerStart,
  footerEnd,
  dimmed = false,
  className,
}: KanbanCardShellProps) {
  return (
    /* Anywhere on the card opens it, its padding too (pulled out to the card's
       edge). The title is the button a keyboard reaches; its click bubbles
       here like any other. */
    <div
      onClick={onOpen}
      className={cn(
        "-m-3 flex w-[calc(100%+1.5rem)] min-w-0 flex-col gap-3 p-3",
        dimmed && "opacity-60",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          {onOpen ? (
            /* Only keys are kept from the card: a press still drags it. */
            <button
              type="button"
              onKeyDown={stopKanbanDrag}
              aria-label={titleLabel}
              title={titleHint}
              className="min-w-0 flex-1 cursor-pointer text-left text-sm font-medium wrap-break-word text-label"
            >
              {title}
            </button>
          ) : (
            <h3
              title={titleHint}
              className="min-w-0 flex-1 text-left text-sm font-medium wrap-break-word text-label"
            >
              {title}
            </h3>
          )}
          {titleAction}
        </div>
        {facts ? <div className="flex min-w-0 flex-wrap items-center gap-1">{facts}</div> : null}
      </div>
      <div aria-hidden className="h-px bg-line" />
      {/* Nothing here is wider than the card: every row wraps, and a chip
          truncates its own text (`kanbanCardChipClass`). */}
      <div className="flex min-w-0 flex-col gap-2">
        {labels ? <div className="flex min-w-0 flex-wrap items-center gap-1">{labels}</div> : null}
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1">{footerStart}</div>
          {footerEnd}
        </div>
      </div>
    </div>
  );
}

/**
 * A card's labels by name, each in its own steady colour (`LabelTag sm`), the
 * first `max` of them; the rest fold into a "+N" chip that names them on hover.
 */
export function KanbanCardLabelTags({ labels, max }: { labels: readonly string[]; max: number }) {
  const shown = labels.slice(0, max);
  const hidden = labels.length - shown.length;
  return (
    <>
      {shown.map((label) => (
        <LabelTag key={label} label={label} size="sm" />
      ))}
      {hidden > 0 ? (
        <span className={cn(kanbanCardChipClass, "text-xs")} title={labels.slice(max).join(", ")}>
          +{hidden}
        </span>
      ) : null}
    </>
  );
}
