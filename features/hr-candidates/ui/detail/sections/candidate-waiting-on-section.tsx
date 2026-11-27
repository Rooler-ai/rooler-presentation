"use client";

import React from "react";

import { cn } from "@/shared/lib/cn";

import type { BlockerRead } from "@/shared/api/generated/models";

export interface CandidateWaitingOnSectionProps {
  blockers: BlockerRead[];
  isLoading: boolean;
}

/**
 * The owner chip's label and colour — "You" in red, "Driver" in primary (Figma
 * 5366:95782). The backend also names `vendor` (a check provider) and
 * `platform` (Rooler itself); the frame draws neither, so they take the
 * secondary label colour.
 */
const ROOLER_CHIP = { label: "Rooler", className: "text-label-secondary" };

const OWNER_CHIP: Record<string, { label: string; className: string }> = {
  you: { label: "You", className: "text-accent-red" },
  driver: { label: "Driver", className: "text-primary" },
  vendor: { label: "Vendor", className: "text-label-secondary" },
  platform: ROOLER_CHIP,
};

/** A blocker's stable key — a code repeats per check, told apart by `ref` (`mvr`, `psp`, an event uuid). */
const blockerKey = (blocker: BlockerRead) => `${blocker.code}:${blocker.ref ?? ""}`;

/**
 * The frame's grid lines: a rule under every row but the last and, from md, one
 * between the two columns. They sit on the cells, not on the columns, so both
 * run the frame's full width / height even when the right column is a row short.
 */
const cellBorders = (index: number, count: number, rows: number) => {
  const twoColumns = count > 1;
  return cn(
    "border-line",
    index < count - 1 && "border-b",
    twoColumns && (index % rows < rows - 1 ? "md:border-b" : "md:border-b-0"),
    twoColumns && index < rows && "md:border-r",
  );
};

const BlockerRow = ({ blocker, className }: { blocker: BlockerRead; className?: string }) => {
  const owner = OWNER_CHIP[blocker.owner] ?? ROOLER_CHIP;
  return (
    <li className={cn("flex items-center gap-3 p-3", className)}>
      <span
        className={cn(
          "flex min-w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface px-2 py-1 text-xs/4.5 font-semibold",
          owner.className,
        )}
      >
        {owner.label}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm/4.5 font-semibold text-label">{blocker.title}</p>
        {blocker.detail ? (
          <p className="text-sm/5 font-medium text-label-tertiary">{blocker.detail}</p>
        ) : null}
      </div>
    </li>
  );
};

/**
 * "What we are waiting on" (Figma 5348:95014): the Pipeline tab's list of
 * what still blocks the hire — the case's `blockers`, derived on the server on
 * every read and already ordered (overdue first, then the longest waiting): an
 * owner chip, what is missing and why it matters — laid out in two columns inside one 16px-radius frame,
 * the rows filling the left column first. One column below `md`. Hidden when
 * nothing is outstanding.
 */
export const CandidateWaitingOnSection = React.memo(function CandidateWaitingOnSection({
  blockers,
  isLoading,
}: CandidateWaitingOnSectionProps) {
  if (isLoading || blockers.length === 0) return null;

  // Rows per column: the left column takes the odd one out.
  const rows = Math.ceil(blockers.length / 2);

  return (
    <section className="flex flex-col gap-2 bg-surface p-3">
      <h2 className="text-lg/6 font-semibold text-label">What we are waiting on</h2>
      <ul
        className={cn(
          "grid overflow-hidden rounded-2xl border border-line bg-surface",
          blockers.length > 1 &&
            "md:grid-flow-col md:grid-cols-2 md:grid-rows-[repeat(var(--rows),auto)]",
        )}
        style={{ "--rows": rows } as React.CSSProperties}
      >
        {blockers.map((blocker, index) => (
          <BlockerRow
            key={blockerKey(blocker)}
            blocker={blocker}
            className={cellBorders(index, blockers.length, rows)}
          />
        ))}
      </ul>
    </section>
  );
});
