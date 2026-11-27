"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";

import type { ActivityFeedTag } from "./types";

export interface ActivityEntryCardProps {
  title: string;
  /** The tertiary line under the title. */
  meta: string;
  tags: ActivityFeedTag[];
  /** ISO datetime — shown as "Today, 11:40 AM", the full stamp in its tooltip. */
  occurredAt: string;
  /** The body's paragraph — left out when empty. */
  text: string;
  /** What a kind adds under the text — a transcript toggle, a due line. */
  children?: ReactNode;
  /** The body's right-hand action — "Open PEV" on an employer's answer. */
  action?: ReactNode;
}

/** A header-band pill: 24px, 8px radius, 12px medium — secondary, or red for a state. */
const TagPill = ({ tag }: { tag: ActivityFeedTag }) => (
  <span
    className={cn(
      "inline-flex h-6 items-center rounded-lg border border-line bg-surface px-2 text-xs/4.5 font-medium whitespace-nowrap",
      tag.tone === "danger" ? "text-accent-red" : "text-label-secondary",
    )}
  >
    {tag.label}
  </span>
);

/**
 * One entry of an Activity feed (Figma 5526:78077 / 78209 / 78240 / 78265):
 * a 16px-radius card whose header band on the card surface holds the title,
 * a tertiary line and, on the right, the tag pills and the time pill; the body
 * keeps the text (and whatever the kind adds under it) on the left and the
 * action on the right, bottom-aligned. A record with none of those (an
 * event-log entry) is the header band alone; an empty tertiary line is left
 * out.
 */
export const ActivityEntryCard = ({
  title,
  meta,
  tags,
  occurredAt,
  text,
  children,
  action,
}: ActivityEntryCardProps) => (
  <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
    <header className="flex items-start justify-between gap-3 border-b border-line bg-surface-card px-3 py-2 last:border-b-0">
      <div className="flex min-w-0 flex-col text-sm/5">
        <h3 className="font-semibold text-label">{title}</h3>
        {meta ? <p className="font-medium text-label-tertiary">{meta}</p> : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        {tags.map((tag) => (
          <TagPill key={tag.label} tag={tag} />
        ))}
        <time
          dateTime={occurredAt}
          title={formatDateTime(occurredAt)}
          className="inline-flex h-6 items-center rounded-lg border border-line bg-surface px-2 text-xs/5 font-medium whitespace-nowrap text-label-tertiary"
        >
          {formatRelativeDayTime(occurredAt)}
        </time>
      </div>
    </header>
    {text || children || action ? (
      <div className="flex items-end justify-between gap-3 p-3">
        <div className="flex min-w-0 max-w-150 flex-1 flex-col gap-2">
          {text ? (
            <p className="text-sm/5 font-medium whitespace-pre-line text-label-secondary">{text}</p>
          ) : null}
          {children}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    ) : null}
  </article>
);
