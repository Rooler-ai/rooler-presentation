"use client";

import type { MouseEvent, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { OutlineStatusBadge, ScopedLink, TruncatedText } from "@/shared/ui";

import { dueHint } from "../lib/attention";
import { DISPATCH_ALERTED_NOTE } from "../lib/license-hold-format";

/**
 * The list's cells (Figma 6820:88506: two-line cells, outline chips).
 */

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell. */
export const emptyCell = <span className="text-sm text-muted-foreground">—</span>;

/** The frame's two-line cell: 14px over 12px secondary. */
export function TwoLines({
  main,
  sub,
  subClassName,
}: {
  main: ReactNode;
  sub?: ReactNode;
  subClassName?: string;
}) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5 font-medium">
      <TruncatedText className="text-sm/5 text-label">{main}</TruncatedText>
      {sub ? (
        <span className={cn("min-w-0 truncate text-xs/4 text-label-secondary", subClassName)}>
          {sub}
        </span>
      ) : null}
    </span>
  );
}

/**
 * The driver's name as a link to their page (a row click opens the record
 * instead); under it, that dispatch was told to arrange a relay.
 */
export function DriverCell({
  driver,
  href,
  dispatchAlerted = false,
}: {
  driver: { uuid: string; name?: string | null } | null | undefined;
  href: (uuid: string) => string;
  dispatchAlerted?: boolean;
}) {
  if (!driver) return emptyCell;
  return (
    <span className="flex min-w-0 flex-col gap-0.5 font-medium">
      <ScopedLink
        href={href(driver.uuid)}
        onClick={stop}
        className="w-fit max-w-full truncate text-sm/5 text-label hover:text-primary hover:underline [text-underline-position:from-font]"
      >
        {driver.name ?? "Driver"}
      </ScopedLink>
      {dispatchAlerted ? (
        <TruncatedText className="text-xs/4 text-label-secondary">
          {DISPATCH_ALERTED_NOTE}
        </TruncatedText>
      ) : null}
    </span>
  );
}

/** A status as the frame's outline chip, its words in the status colour. */
export function StatusChip({ label, color }: { label: string; color: string }) {
  return (
    <OutlineStatusBadge
      label={
        <TruncatedText>
          <span style={{ color }}>{label}</span>
        </TruncatedText>
      }
      className="max-w-full px-2"
    />
  );
}

/** What a row is ("License action", "Conviction notice"), as a quiet chip. */
export function TypeChip({ label }: { label: string }) {
  return <OutlineStatusBadge label={label} className="px-2 text-label-secondary" />;
}

/**
 * A due date with what is due and how far it is underneath ("Signed notice ·
 * in 5 days", "3 days late"). Shows only while the date still matters
 * (`open`); red is the backend's `late`.
 */
export function DueCell({
  dueOn,
  late,
  open,
  what,
}: {
  dueOn: string | null | undefined;
  late: boolean | null | undefined;
  open: boolean;
  /** What the date is the deadline of ("Signed notice"). */
  what: string;
}) {
  if (!dueOn || !open) return emptyCell;
  const hint = dueHint(dueOn, late, new Date());
  return (
    <span className="flex min-w-0 flex-col gap-0.5 font-medium">
      <span className={cn("text-sm/5 tabular-nums", hint?.late ? "text-accent-red" : "text-label")}>
        {formatDate(dueOn)}
      </span>
      <span
        className={cn(
          "truncate text-xs/4",
          hint?.late ? "text-accent-red" : "text-label-secondary",
        )}
      >
        {what}
        {hint ? ` · ${hint.text.toLowerCase()}` : ""}
      </span>
    </span>
  );
}
