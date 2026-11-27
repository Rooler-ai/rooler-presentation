import type { ComponentType, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";
import { HoverPrefetchLink } from "@/shared/ui/hover-prefetch-link";
import { ScopedLink } from "@/shared/ui/scoped-link";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconFlag02 } from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";

import type {
  SafetyDeadlineRow,
  SafetyFactStripItem,
  SafetyFigureCard,
  SafetyLinkTile,
} from "../../model/record-main";
import { SAFETY_TONE_CLASSES, type SafetyTone } from "../../model/tone";
import { SafetyToneDot } from "../safety-pill";

/*
 * The Main tab of a Safety record page (claim 5928:96245, inspection
 * 2178:177036): white panels 4px apart on the secondary background — a top
 * panel of figure cards, then rows of two panels, side by side once the
 * column is 56rem wide (sized by the column, not the viewport: the sidebar
 * and the rail take their share) and stacked under it.
 */

/** The tab's column: the container the panels' `@4xl` / `@3xl` queries read. */
export function SafetyMainColumn({
  children,
  busy = false,
}: {
  children: ReactNode;
  /** The loading skeleton. */
  busy?: boolean;
}) {
  return (
    <div className="@container flex flex-col gap-1 xl:min-h-full" aria-busy={busy || undefined}>
      {children}
    </div>
  );
}

/** A row of two panels; the rows share the column's leftover height. */
export function SafetyMainRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col gap-1 @4xl:flex-row">{children}</div>;
}

/** A full-width white panel with 12px padding (the figure cards, the violations table). */
export function SafetyMainSection({
  label,
  name,
  id,
  children,
}: {
  /** Names a section without a visible title ("Overview"). */
  label?: string;
  /** The error boundary's name. */
  name: string;
  /** An anchor to scroll to (`#close-out`). */
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-label={label} className="flex scroll-mt-1 flex-col gap-3 bg-surface p-3">
      <ReportingBoundary name={name} variant="compact">
        {children}
      </ReportingBoundary>
    </section>
  );
}

/** A panel's foot action (Open tasks, Enter the date, Change decision): 36px outline, primary text. */
export const safetyPanelButtonClass =
  "h-9 gap-1.5 rounded-[10px] border-line px-3 text-primary shadow-none [&_svg]:size-4";

/**
 * One titled panel: the title (18/24 semibold) with an optional chip on the
 * right, the body 12px under it, and an optional action pinned to the
 * panel's foot. The body has its own error boundary, so a failed panel leaves
 * the title and the other panels up. Side by side a panel takes half its row
 * and its row's height; stacked it keeps to its content, but `grow` (the last
 * panel) runs on to the bottom of the column.
 */
export function SafetyMainPanel({
  name,
  id,
  title,
  chip,
  footer,
  grow = false,
  children,
  className,
}: {
  /** The error boundary's name ("claim-main-deadlines"). */
  name: string;
  /** An anchor to scroll to (the dispute's court panel). */
  id?: string;
  title: string;
  chip?: ReactNode;
  footer?: ReactNode;
  grow?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "flex min-w-0 scroll-mt-1 flex-col justify-between gap-3 bg-surface p-3",
        grow ? "flex-1" : "@4xl:flex-1",
        className,
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg/6 font-semibold text-label">{title}</h2>
          {chip}
        </div>
        <ReportingBoundary name={name} variant="compact">
          {children}
        </ReportingBoundary>
      </div>
      {footer ? <div className="flex">{footer}</div> : null}
    </section>
  );
}

/** A panel's quiet line when it has nothing to show ("No deadlines."). */
export function SafetyPanelEmpty({ children }: { children: ReactNode }) {
  return <p className="text-sm/5 font-medium text-label-tertiary">{children}</p>;
}

/** The Figma "Status" outline pill in a Safety tone (Stage 4 of 6, On time, Repairs due, Resolved ✓). */
export function SafetyToneChip({
  label,
  tone = "muted",
  icon,
}: {
  label: string;
  tone?: SafetyTone;
  /** A 14px trailing icon in the label's colour. */
  icon?: ComponentType<{ className?: string }>;
}) {
  return (
    <OutlineStatusBadge
      label={label}
      icon={icon}
      className={cn("px-2", SAFETY_TONE_CLASSES[tone].text)}
    />
  );
}

const FIGURE_CARD_CLASS =
  "flex min-w-0 flex-col rounded-2xl border border-line bg-surface-card p-3";

/**
 * The top panel's figure cards (Figma 5939:96864, 5985:72326): four to a row
 * from a 48rem column, two under it — a 14px label, the 28px figure and a
 * 12px tertiary line, each cut to "…" with the whole text on hover.
 */
export function SafetyFigureCards({
  label,
  cards,
}: {
  /** Names the list for screen readers ("Money"). */
  label: string;
  cards: readonly SafetyFigureCard[];
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
      {cards.map((card) => (
        <li key={card.label} className={FIGURE_CARD_CLASS}>
          <TruncatedText className="text-sm/6 font-medium text-label-secondary">
            {card.label}
          </TruncatedText>
          <TruncatedText className="text-[28px]/10 font-semibold text-label">
            {card.value}
          </TruncatedText>
          <TruncatedText
            className={cn(
              "text-xs/5 font-medium",
              card.tone ? SAFETY_TONE_CLASSES[card.tone].text : "text-label-tertiary",
            )}
          >
            {card.sub}
          </TruncatedText>
        </li>
      ))}
    </ul>
  );
}

/** A fact strip's columns from a 48rem column: as many as it has facts, up to four. */
const FACT_STRIP_COLUMNS = [
  "@3xl:grid-cols-1",
  "@3xl:grid-cols-1",
  "@3xl:grid-cols-2",
  "@3xl:grid-cols-3",
  "@3xl:grid-cols-4",
] as const;

/**
 * One bordered strip of facts (Figma 6159:97173 the crash page's top,
 * 6258:102741 the dispute's): label over a 14px semibold value, the cells a
 * hairline apart — one row of up to four from a 48rem column, two to a row
 * under it, an odd last cell across both. Each text cut to "…" with the whole
 * of it on hover.
 */
export function SafetyFactStrip({
  label,
  items,
}: {
  /** Names the list for screen readers ("At a glance"). */
  label: string;
  items: readonly SafetyFactStripItem[];
}) {
  return (
    <ul
      aria-label={label}
      // The hairlines are the strip's background showing through 1px gaps.
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line",
        FACT_STRIP_COLUMNS[Math.min(items.length, 4)],
      )}
    >
      {items.map((item) => (
        <li
          key={item.label}
          // An odd last cell spans the two-column row, so no bare hairline shows.
          className="flex min-w-0 flex-col gap-0.5 bg-surface-secondary px-4 py-3 last:odd:col-span-2 @3xl:last:odd:col-span-1"
        >
          <TruncatedText className="text-sm/5 font-medium text-label-tertiary">
            {item.label}
          </TruncatedText>
          <TruncatedText className="text-sm/[22px] font-semibold text-label">
            {item.value}
          </TruncatedText>
        </li>
      ))}
    </ul>
  );
}

/** A fact strip while the record loads. */
export function SafetyFactStripSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line",
        FACT_STRIP_COLUMNS[Math.min(count, 4)],
      )}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-0.5 bg-surface-secondary px-4 py-3 last:odd:col-span-2 @3xl:last:odd:col-span-1"
        >
          <SafetySkeletonLine box="h-5" bar="h-3.5 w-24" />
          <SafetySkeletonLine box="h-[22px]" bar="h-3.5 w-32" />
        </div>
      ))}
    </div>
  );
}

/**
 * "What happened" (claim 5939:96934, crash 6159:96794): a bordered box, its
 * title row on the card background with the record's outline chips, then the
 * story (when there is one) and a 12px tertiary line under it ("Incident Oct
 * 2, 2026, 1:20 AM · I-40 W near Cookeville, TN · …").
 */
export function SafetyWhatHappened({
  chips,
  line,
  children,
}: {
  /** `SafetyToneChip`s on the title row's right. */
  chips?: ReactNode;
  line?: string | null;
  /** The story, as written. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-surface-card p-3">
        <h2 className="text-base/6 font-semibold text-label">What happened</h2>
        {chips ? <div className="flex flex-wrap items-center gap-1.5">{chips}</div> : null}
      </div>
      {children || line ? (
        <div className="flex flex-col gap-2 px-3 py-2 font-medium">
          {children ? (
            <p className="text-sm/5 break-words whitespace-pre-line text-label">{children}</p>
          ) : null}
          {line ? <p className="text-xs/5 text-label-tertiary">{line}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** A bar centred in a text line's box, so nothing shifts when the text arrives. */
export function SafetySkeletonLine({ box, bar }: { box: string; bar: string }) {
  return (
    <span className={cn("flex items-center", box)}>
      <Skeleton className={bar} />
    </span>
  );
}

/** The figure cards while the record loads. */
export function SafetyFigureCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={FIGURE_CARD_CLASS}>
          <SafetySkeletonLine box="h-6" bar="h-3.5 w-28" />
          <SafetySkeletonLine box="h-10" bar="h-7 w-36" />
          <SafetySkeletonLine box="h-5" bar="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

/** Three text lines, for a panel's body while the record loads. */
export function SafetyPanelLinesSkeleton() {
  return (
    <div className="flex flex-col gap-1.5">
      <SafetySkeletonLine box="h-5" bar="h-3.5 w-3/5" />
      <SafetySkeletonLine box="h-5" bar="h-3.5 w-2/5" />
      <SafetySkeletonLine box="h-5" bar="h-3.5 w-1/2" />
    </div>
  );
}

export interface SafetyDotItem {
  key: string;
  title: string;
  /** The 12px line under the title (when, and the detail). */
  sub?: string;
  /** The 8px dot: `warning` (orange) by default, `danger` once late. */
  tone?: SafetyTone;
  /** Read after the title by screen readers (", late"). */
  srNote?: string;
  /** Right of the row — a pill ("Late since Oct 27"). */
  trailing?: ReactNode;
}

/**
 * The panels' dot rows (Figma 5949:97268, 5985:72386): an 8px dot and the
 * title (14/20), the sub line under it (12/16 secondary, up to two lines),
 * an optional pill on the right.
 */
export function SafetyDotList({
  label,
  items,
}: {
  label: string;
  items: readonly SafetyDotItem[];
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {items.map((item) => (
        <li key={item.key} className="flex min-w-0 items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-2">
              <SafetyToneDot tone={item.tone ?? "warning"} />
              <TruncatedText className="min-w-0 text-sm/5 font-medium text-label">
                {item.title}
              </TruncatedText>
              {item.srNote ? <span className="sr-only">{item.srNote}</span> : null}
            </span>
            {item.sub ? (
              <TruncatedText lines={2} className="pl-4 text-xs/4 font-medium text-label-secondary">
                {item.sub}
              </TruncatedText>
            ) : null}
          </div>
          {item.trailing ? <div className="shrink-0">{item.trailing}</div> : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * Progress of a record's work (Figma 5949:97699): the line on the left, the
 * count on the right ("1 of 4 tasks done"), an 8px bar under them filled in
 * primary. No bar while there is nothing to count.
 */
export function SafetyProgress({
  line,
  done,
  total,
  noun,
  pending = false,
}: {
  line: string;
  done: number;
  total: number;
  /** What is counted, plural ("tasks" → "1 of 4 tasks done"). */
  noun: string;
  /** The count is still loading. */
  pending?: boolean;
}) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <TruncatedText className="min-w-0 text-sm/5 font-medium text-label">{line}</TruncatedText>
        {pending ? (
          <Skeleton className="h-3.5 w-24 shrink-0" />
        ) : total > 0 ? (
          <span className="shrink-0 text-xs/5 font-medium text-label-secondary">
            {done} of {total} {noun} done
          </span>
        ) : null}
      </div>
      {total > 0 ? (
        <div
          role="progressbar"
          aria-label={`${noun} done`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="h-2 overflow-hidden rounded-xl bg-surface-tertiary"
        >
          <div className="h-full rounded-xl bg-primary" style={{ width: `${percent}%` }} />
        </div>
      ) : null}
    </div>
  );
}

const TILE_GRID_CLASS = "grid grid-cols-1 gap-1.5 @md:grid-cols-2";

/**
 * Linked records (Figma 5949:97722, 5985:72439): 58px tiles two to a row
 * once the panel is 28rem wide — a flag in a white 36px box, the title (a
 * link where it leads somewhere) and a line under it; amber with a red line
 * for something missing.
 */
export function SafetyLinkTiles({
  tiles,
  loading = false,
  emptyText,
  error,
}: {
  tiles: readonly SafetyLinkTile[];
  loading?: boolean;
  emptyText: string;
  /** Shown under the tiles when one of their sources failed. */
  error?: string | null;
}) {
  return (
    <div className="@container">
      {loading ? (
        <div className={TILE_GRID_CLASS}>
          <Skeleton className="h-[58px] rounded-2xl" />
          <Skeleton className="h-[58px] rounded-2xl" />
        </div>
      ) : (
        <>
          {tiles.length > 0 ? (
            <ul aria-label="Linked records" className={TILE_GRID_CLASS}>
              {tiles.map((tile) => (
                <LinkTile key={tile.key} tile={tile} />
              ))}
            </ul>
          ) : (
            <SafetyPanelEmpty>{emptyText}</SafetyPanelEmpty>
          )}
          {error ? (
            <p className="mt-1.5 text-sm/5 font-medium text-label-tertiary">{error}</p>
          ) : null}
        </>
      )}
    </div>
  );
}

function LinkTile({ tile }: { tile: SafetyLinkTile }) {
  return (
    <li
      className={cn(
        "flex min-h-[58px] min-w-0 items-center gap-3 rounded-2xl border border-line p-3",
        tile.warn ? "bg-accent-yellow/10" : "bg-surface-card",
      )}
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-label"
      >
        <IconFlag02 className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {tile.href && tile.scoped ? (
          <HoverPrefetchLink
            href={tile.href}
            className="min-w-0 text-sm/5 font-medium text-primary underline"
          >
            <TruncatedText>{tile.title}</TruncatedText>
          </HoverPrefetchLink>
        ) : tile.href ? (
          <ScopedLink
            href={tile.href}
            className="min-w-0 text-sm/5 font-medium text-primary underline"
          >
            <TruncatedText>{tile.title}</TruncatedText>
          </ScopedLink>
        ) : (
          <TruncatedText className="text-sm/5 font-medium text-label">{tile.title}</TruncatedText>
        )}
        {tile.sub ? (
          <TruncatedText
            className={cn(
              "text-xs/4 font-medium",
              tile.warn ? "text-accent-red" : "text-label-secondary",
            )}
          >
            {tile.sub}
          </TruncatedText>
        ) : null}
      </span>
    </li>
  );
}

/**
 * Deadlines (Figma 5949:97268 claim, 5985:72386 inspection): the chip (Late /
 * Due soon / On time — `safetyDeadlinesChip`), a dot row per deadline — red
 * once late — with an optional pill on the right, and the page's own foot
 * action ("Enter the date").
 */
export function SafetyDeadlinesPanel({
  name,
  rows,
  chip,
  footer,
  emptyText = "No deadlines.",
}: {
  /** The error boundary's name. */
  name: string;
  rows: readonly SafetyDeadlineRow[];
  chip: { label: string; tone: SafetyTone } | null;
  footer?: ReactNode;
  emptyText?: string;
}) {
  return (
    <SafetyMainPanel
      name={name}
      title="Deadlines"
      chip={chip ? <SafetyToneChip label={chip.label} tone={chip.tone} /> : null}
      footer={footer}
    >
      {rows.length > 0 ? (
        <SafetyDotList
          label="Deadlines"
          items={rows.map((row) => ({
            key: row.key,
            title: row.title,
            sub: row.sub,
            tone: row.dot ?? (row.state === "late" ? "danger" : "warning"),
            srNote: row.state === "late" ? ", late" : undefined,
            trailing: row.pill ? (
              <SafetyToneChip label={row.pill.label} tone={row.pill.tone} />
            ) : null,
          }))}
        />
      ) : (
        <SafetyPanelEmpty>{emptyText}</SafetyPanelEmpty>
      )}
    </SafetyMainPanel>
  );
}

/**
 * A titled panel while the record loads: the real title over three text
 * bars, or two Linked records tiles (`tiles`).
 */
export function SafetyMainPanelSkeleton({
  name,
  title,
  tiles = false,
  grow = false,
}: {
  /** The error boundary's name. */
  name: string;
  title: string;
  tiles?: boolean;
  grow?: boolean;
}) {
  return (
    <SafetyMainPanel name={name} title={title} grow={grow}>
      {tiles ? (
        <div className="@container">
          <div className={TILE_GRID_CLASS}>
            <Skeleton className="h-[58px] rounded-2xl" />
            <Skeleton className="h-[58px] rounded-2xl" />
          </div>
        </div>
      ) : (
        <SafetyPanelLinesSkeleton />
      )}
    </SafetyMainPanel>
  );
}
