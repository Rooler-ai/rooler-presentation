"use client";

import type { TaskPriority, TaskRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { ScopedLink, TASK_PRIORITY_CLASS, TASK_PRIORITY_LABELS } from "@/shared/ui";
import {
  IconArrowNarrowUpRight,
  IconCalendar,
  IconFlag02,
  IconLink03,
  IconStar06,
} from "@/shared/ui/icons";
import {
  kanbanCardChipClass as chipClass,
  kanbanCardChipOverdueClass,
} from "@/shared/ui/kanban-card";

import { formatTaskDate, stateColor, taskDue, taskRecordPath, type DueTone } from "../model";
import { capitalize } from "@/shared/lib/format";

export interface TaskStateChipProps {
  /** The state's label from `/tasks/types` (or the task's `state_label`). */
  label: string;
  /** `StateSpecRead.color` — a token name or a hex; anything else draws a neutral dot. */
  color?: string | null;
  className?: string;
}

/**
 * A typed task's state — "Needs a person", "Dismissed" — as the board's 24px
 * chip with a dot in the state's colour. The label and the colour come from
 * `/tasks/types`; nothing is hard-coded (see `stateColor`).
 */
export function TaskStateChip({ label, color, className }: TaskStateChipProps) {
  const { dotClassName, dotStyle } = stateColor(color);
  return (
    <span className={cn(chipClass, className)} title={`State: ${label}`}>
      <span
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full", dotClassName)}
        style={dotStyle}
      />
      <span className="truncate">{label}</span>
    </span>
  );
}

/**
 * A compliance card that keeps the driver off the road (`taskBlocksDriving`) —
 * red, so it reads apart from a routine reminder.
 */
export function BlocksDrivingChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(chipClass, kanbanCardChipOverdueClass, className)}
      title="This check keeps the driver off the road until it is fixed"
    >
      Can&apos;t drive
    </span>
  );
}

const DUE_TONE_CHIP: Record<DueTone, string> = {
  overdue: kanbanCardChipOverdueClass,
  soon: "text-accent-orange",
  calm: "",
};

export interface DueBucketBadgeProps {
  task: Pick<TaskRead, "due_bucket" | "due_label" | "due_date">;
  className?: string;
}

/**
 * When a task is due, in the backend's words (`due_bucket` + `due_label`):
 * "2 days overdue" in red, "Due in 3 days" in orange while due soon, the date
 * alone further out (its label in the tooltip). A due date with nothing to say
 * (`due_bucket: none` — the task is done) is the plain date; no due date, nothing.
 */
export function DueBucketBadge({ task, className }: DueBucketBadgeProps) {
  const due = taskDue(task);
  if (!due && !task.due_date) return null;
  const date = task.due_date ? formatTaskDate(task.due_date) : null;
  const loud = due && due.tone !== "calm";
  const text = loud ? due.label : (date ?? due?.label ?? "");
  return (
    <span
      className={cn(chipClass, due && DUE_TONE_CHIP[due.tone], className)}
      title={loud && date ? `Due ${date}` : (due?.label ?? "Due date")}
    >
      <IconCalendar className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{text}</span>
    </span>
  );
}

/** A task's priority as the board's 24px chip: the flag and the name in the priority's colour. */
export function TaskPriorityChip({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  return (
    <span className={cn(chipClass, TASK_PRIORITY_CLASS[priority], className)}>
      <IconFlag02 className="size-4 shrink-0" aria-hidden />
      {TASK_PRIORITY_LABELS[priority]}
    </span>
  );
}

/** "Drivers" → "Driver": the record kind when the link carries no chip text. */
const recordKind = (ownerType: string) => {
  const words = ownerType.replace(/[_-]+/g, " ").trim();
  const singular = words.endsWith("s") ? words.slice(0, -1) : words;
  return capitalize(singular);
};

/**
 * The record a task is about (`task.related`) — "Driver #4237 ↗" — as a chip
 * that opens the record's page (`taskRecordPath`, through `ScopedLink`). A
 * record kind with no page of its own is the same chip as plain text. The text
 * is the backend's (`label`, else the person's `name`).
 */
export function TaskRecordChip({
  related,
  className,
}: {
  related: NonNullable<TaskRead["related"]>;
  className?: string;
}) {
  const text = related.label?.trim() || related.name?.trim() || recordKind(related.owner_type);
  const href = taskRecordPath(related.owner_type, related.owner_uuid);
  if (!href) {
    return (
      <span className={cn(chipClass, "text-xs", className)} title={text}>
        <IconLink03 className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{text}</span>
      </span>
    );
  }
  return (
    <ScopedLink
      href={href}
      title={`Open ${text}`}
      className={cn(
        chipClass,
        "text-xs text-label hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-primary-disabled-light focus-visible:outline-none",
        className,
      )}
    >
      <span className="truncate">{text}</span>
      <IconArrowNarrowUpRight className="size-3.5 shrink-0" aria-hidden />
    </ScopedLink>
  );
}

/** "AI" — a card the AI agent made (`ai_generated`). */
export function TaskAiChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(chipClass, "text-xs text-primary", className)}
      title="Created by the AI agent"
    >
      AI
      <IconStar06 className="size-3.5 shrink-0" aria-hidden />
    </span>
  );
}
