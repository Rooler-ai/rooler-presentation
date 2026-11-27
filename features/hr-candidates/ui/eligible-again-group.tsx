"use client";

import { memo, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { kanbanCardActionGuard, TruncatedText } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconChevronDown } from "@/shared/ui/icons";

import { canReengageCase } from "../lib/reengage";
import { CLEARINGHOUSE_QUERY_NOTE, SNOOZE_MONTHS } from "../lib/resurface";
import type { CandidateRow } from "../model/candidate-row";
import type { ArchivedCaseActions, ArchivedCaseTarget } from "./use-archived-case-actions";

/** Cards shown before "Show all N". */
const COLLAPSED_COUNT = 5;

export const archivedTargetOf = (row: CandidateRow): ArchivedCaseTarget => ({
  uuid: row.id,
  name: row.fullName || "The candidate",
  stage: row.stage,
  needsClearinghouseQuery: Boolean(row.raw.needs_clearinghouse_query),
});

const ACTION_CLASS = "h-7 rounded-lg px-2 text-xs shadow-none";

/**
 * One Eligible again card: an archived person whose eligible-again date came.
 * Name and position, the archive reason (masked by the server) and why they
 * are back, the Clearinghouse note, then Re-engage, Snooze and Don't
 * resurface. Not a kanban item — it is never dragged; a click opens the
 * archived case.
 */
const EligibleAgainCard = memo(function EligibleAgainCard({
  row,
  onOpen,
  actions,
}: {
  row: CandidateRow;
  onOpen: (id: string) => void;
  actions: ArchivedCaseActions;
}) {
  const target = archivedTargetOf(row);
  const subtitle = [row.position, row.location].filter(Boolean).join(" · ");
  const because = row.raw.eligible_again_because;
  // The group never holds a re-engaged case; the reason rule still applies.
  const reengageable = actions.canReengage && canReengageCase(row.raw);

  return (
    <div
      onClick={() => onOpen(row.id)}
      className="flex w-full cursor-pointer flex-col gap-1.5 rounded-[20px] border border-line bg-surface p-2 shadow-kanban-card"
    >
      <div className="min-w-0">
        <TruncatedText className="text-sm font-medium text-label">{row.fullName}</TruncatedText>
        {subtitle ? (
          <TruncatedText className="text-xs text-label-secondary">{subtitle}</TruncatedText>
        ) : null}
      </div>
      <div className="flex flex-col gap-0.5 rounded-xl border border-line px-2 py-1.5 text-xs">
        <TruncatedText className="font-medium text-label">
          {row.archivedReasonLabel ?? "Archived"}
        </TruncatedText>
        {because ? (
          <TruncatedText lines={2} className="text-label-secondary">
            {because}
          </TruncatedText>
        ) : null}
        {row.raw.needs_clearinghouse_query ? (
          <span className="text-accent-orange">{CLEARINGHOUSE_QUERY_NOTE}</span>
        ) : null}
      </div>
      {reengageable || actions.canResurface ? (
        <div {...kanbanCardActionGuard} className="flex flex-wrap items-center gap-1">
          {reengageable ? (
            <Button
              type="button"
              variant="outline"
              className={ACTION_CLASS}
              onClick={() => actions.reengage(target)}
            >
              Re-engage
            </Button>
          ) : null}
          {actions.canResurface ? (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className={cn(ACTION_CLASS, "gap-0.5 text-label-secondary")}
                    disabled={actions.isSnoozing}
                  >
                    Snooze
                    <IconChevronDown className="size-3.5" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {SNOOZE_MONTHS.map((months) => (
                    <DropdownMenuItem key={months} onSelect={() => actions.snooze(target, months)}>
                      {months} months
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                type="button"
                variant="ghost"
                className={cn(ACTION_CLASS, "text-label-secondary")}
                onClick={() => actions.stopResurface(target)}
              >
                Don&apos;t resurface
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

/**
 * "Eligible again", pinned above the Lead column's cards
 * (`BoardColumnRead.eligible_again`, oldest date first): archived people whose
 * date came. Five, then "Show all N" — either way the list scrolls inside a
 * capped box so it never pushes the Lead cards out of the column.
 */
export function EligibleAgainGroup({
  rows,
  onOpen,
  actions,
}: {
  rows: CandidateRow[];
  onOpen: (id: string) => void;
  actions: ArchivedCaseActions;
}) {
  const [expanded, setExpanded] = useState(false);
  if (rows.length === 0) return null;
  const shown = expanded ? rows : rows.slice(0, COLLAPSED_COUNT);
  const hidden = rows.length - shown.length;

  return (
    <section
      aria-label="Eligible again"
      className="flex shrink-0 flex-col gap-1 rounded-2xl border border-dashed border-line p-1"
    >
      <div className="flex items-center justify-between gap-2 px-2 pt-1">
        <h3 className="text-xs font-semibold text-label">Eligible again</h3>
        <span className="text-xs tabular-nums text-label-secondary">{rows.length}</span>
      </div>
      <div className="flex max-h-[300px] flex-col gap-1 overflow-y-auto overscroll-contain">
        {shown.map((row) => (
          <EligibleAgainCard key={row.id} row={row} onOpen={onOpen} actions={actions} />
        ))}
      </div>
      {hidden > 0 || expanded ? (
        <Button
          type="button"
          variant="ghost"
          className="h-7 self-start rounded-lg px-2 text-xs text-primary"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Show fewer" : `Show all ${rows.length}`}
        </Button>
      ) : null}
    </section>
  );
}
