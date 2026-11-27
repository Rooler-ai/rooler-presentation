"use client";

import type { ComplianceItemRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { TaskPeopleAvatars } from "@/shared/ui";
import { IconCalendar, IconClockRewind, IconMessageTextSquare } from "@/shared/ui/icons";
import {
  KanbanCardLabelTags,
  KanbanCardShell,
  kanbanCardChipClass as chipClass,
  kanbanCardChipOverdueClass,
} from "@/shared/ui/kanban-card";

import { cfrChipLabel, complianceDueTone, complianceScopeChip } from "../lib/board";

/** Rule chips drawn by name on a card; the rest fold into "+N". */
const MAX_CARD_RULES = 1;

export interface ComplianceItemCompactCardProps {
  item: ComplianceItemRead;
  /** Opens the item's dialog (`?item=<uuid>`, `useComplianceItemParam`). */
  onOpen: (itemUuid: string) => void;
  /** Just became the item to show next after an action: outlined. */
  focused?: boolean;
}

/**
 * One item on the five-column board, in the task board's card anatomy
 * (`KanbanCardShell`): the title; the due label (red once overdue or
 * blocking, like a task's due date) and the scope + subject as fact chips;
 * the first rule chip (+N) as labels; the history / comment
 * counts and the owner's initials. The whole card opens the item dialog, where
 * every action runs.
 */
export function ComplianceItemCompactCard({
  item,
  onOpen,
  focused = false,
}: ComplianceItemCompactCardProps) {
  const rules = (item.rules ?? []).map((rule) => cfrChipLabel(rule.cfr));
  const historyCount = item.history_count ?? 0;
  const commentsCount = item.comments_count ?? 0;
  const overdue = complianceDueTone(item) === "danger";
  const owner = item.owner?.name;
  const scope = complianceScopeChip(item.scope);

  return (
    <KanbanCardShell
      onOpen={() => onOpen(item.uuid)}
      title={item.title}
      titleLabel={`${item.title}. Open item`}
      // The column's scroller clips an outer focus ring.
      className={cn(focused && "rounded-2xl ring-2 ring-primary/40 ring-inset")}
      facts={
        <>
          {item.due_label ? (
            <span
              className={cn(chipClass, overdue && kanbanCardChipOverdueClass)}
              title={overdue ? "Overdue" : "Due"}
            >
              <IconCalendar className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{item.due_label}</span>
            </span>
          ) : null}
          <span className={chipClass} title={`${scope}: ${item.subject.label}`}>
            <span className="shrink-0">{scope}</span>
            <span className="truncate text-label">{item.subject.label}</span>
          </span>
        </>
      }
      labels={rules.length > 0 ? <KanbanCardLabelTags labels={rules} max={MAX_CARD_RULES} /> : null}
      footerStart={
        <>
          {historyCount > 0 ? (
            <span className={chipClass} title={`${historyCount} in history`}>
              <IconClockRewind className="size-4 shrink-0" aria-hidden />
              {historyCount}
            </span>
          ) : null}
          {commentsCount > 0 ? (
            <span
              className={chipClass}
              title={`${commentsCount} ${commentsCount === 1 ? "comment" : "comments"}`}
            >
              <IconMessageTextSquare className="size-4 shrink-0" aria-hidden />
              {commentsCount}
            </span>
          ) : null}
        </>
      }
      footerEnd={
        <span className="shrink-0" title={owner ?? "No owner yet"}>
          <TaskPeopleAvatars names={owner ? [owner] : []} />
        </span>
      }
    />
  );
}
