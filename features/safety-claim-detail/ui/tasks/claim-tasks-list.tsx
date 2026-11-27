"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { AssigneeSelect } from "@/entities/member";
import type { ClaimTaskRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Button } from "@/shared/ui/components/button";
import { IconCheck, IconClock, IconDotsVertical } from "@/shared/ui/icons";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";

import {
  CLAIM_TASK_COLUMNS,
  claimTaskAction,
  claimTaskColumn,
  isTaskOverdue,
  LOSS_OF_USE_HINT,
  taskSubline,
  type ClaimTaskAction,
  type ClaimTaskColumn,
} from "../../lib/claim-tasks";
import { formatShortDate, todayIso } from "../../lib/dates";

type StatusTab = "all" | ClaimTaskColumn | "overdue";

/** The tabs over the list (Figma 7209:86774): All · To do · In progress · Overdue · Done. */
const STATUS_TABS: { value: StatusTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "overdue", label: "Overdue" },
  { value: "done", label: "Done" },
];

/** `?task_status=`; absent = All. */
const STATUS_PARAM = "task_status";

const parseStatusTab = (value: string | null): StatusTab =>
  STATUS_TABS.some((tab) => tab.value === value) ? (value as StatusTab) : "all";

const STATUS_LABEL: Record<ClaimTaskColumn, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

/** The action of a stage's own record task (payments, the charge, the outcome). */
const KIND_ACTION: Record<string, string> = {
  payment_out: "Record payment",
  payment_in: "Record payment",
  driver_charge: "Charge driver",
  outcome: "Note outcome",
};

const FORM_ACTION: Record<string, string> = {
  estimate: "Enter the estimate",
  repair_invoice: "Record the invoice",
  downtime: "Count the days",
  written_claim: "Answer the checks",
  insurer_offer: "Record the offer",
  acknowledgment: "Record it",
};

const actionLabel = (action: ClaimTaskAction): string => {
  switch (action.type) {
    case "complete":
      return FORM_ACTION[action.form] ?? "Fill in";
    case "insurer_report":
      return "Record the report";
    case "osha_log":
      return "Enter it on the log";
    case "work_status":
      return "Record the status";
    case "days_away":
      return "Record days away";
    case "injury":
      return "Fill in";
    case "recovery":
      return action.action === "send"
        ? "Send the demand"
        : action.action === "answer"
          ? "Record their answer"
          : "Add loss of use";
  }
};

/** What a task's action says: the record it takes, "View" once it's done; `null` = a plain task. */
export const claimTaskButtonLabel = (task: ClaimTaskRead): string | null => {
  const kind = KIND_ACTION[task.kind ?? ""];
  const action = claimTaskAction(task);
  if (!kind && !action) return null;
  if (task.done_at) return "View";
  return kind ?? (action ? actionLabel(action) : null);
};

/** "1 day overdue", "5 days overdue". */
const overdueText = (dueDate: string, today: string): string => {
  const days = Math.max(
    1,
    Math.round(
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / 86_400_000,
    ),
  );
  return `${days} ${days === 1 ? "day" : "days"} overdue`;
};

/** The row's round 30px "⋯" (Figma 7209:87465). */
const rowButtonClass =
  "flex size-[30px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-secondary text-label hover:bg-surface-tertiary data-[state=open]:bg-surface-tertiary";

/** The design's chip frame (its Priority chip): 24px, 8px radius, 12/16 medium. */
const chipClass =
  "inline-flex h-6 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-xs/4 font-medium whitespace-nowrap";

export interface ClaimTasksListProps {
  tasks: ClaimTaskRead[];
  canEdit: boolean;
  /** Opens the task: its record form, its action form, or the plain task's dialog. */
  onOpen: (task: ClaimTaskRead) => void;
  /**
   * Puts the task in To do, In progress or Done. Done on a task that takes a
   * record opens its form instead (the caller decides).
   */
  onSetStatus: (task: ClaimTaskRead, status: ClaimTaskColumn) => void;
  onAssign: (task: ClaimTaskRead, assigneeUuid: string | null, name: string | null) => void;
  /** False for a task that can't go (a stage's own record tasks). */
  canDelete: (task: ClaimTaskRead) => boolean;
  onDelete: (task: ClaimTaskRead) => void;
}

/**
 * The Tasks tab's list, styled after the task board's List view (Figma
 * 7209:86774 / 7209:87465): the status tabs, then a bordered table — Task (the
 * title, the task's line from the claim's records under it, "Optional") ·
 * Assignee · Status · Due date · the task's own button ("Record payment",
 * "Charge driver", "Enter the estimate"…, which opens its form) and a "⋯" with
 * the status moves and delete. A row opens the task.
 */
export function ClaimTasksList({
  tasks,
  canEdit,
  onOpen,
  onSetStatus,
  onAssign,
  canDelete,
  onDelete,
}: ClaimTasksListProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const status = parseStatusTab(searchParams.get(STATUS_PARAM));
  const today = todayIso();

  const hrefFor = useCallback(
    (value: StatusTab) => {
      const params = new URLSearchParams(search);
      if (value === "all") params.delete(STATUS_PARAM);
      else params.set(STATUS_PARAM, value);
      const query = params.toString();
      return query ? `${pathname}?${query}` : pathname;
    },
    [pathname, search],
  );

  const tabs = useMemo(
    () =>
      STATUS_TABS.map((tab) => {
        const count =
          tab.value === "all"
            ? tasks.length
            : tab.value === "overdue"
              ? tasks.filter((task) => isTaskOverdue(task, today)).length
              : tasks.filter((task) => claimTaskColumn(task) === tab.value).length;
        return { href: hrefFor(tab.value), label: tab.label, count };
      }),
    [tasks, hrefFor, today],
  );

  const rows = useMemo(() => {
    if (status === "all") return tasks;
    if (status === "overdue") return tasks.filter((task) => isTaskOverdue(task, today));
    return tasks.filter((task) => claimTaskColumn(task) === status);
  }, [tasks, status, today]);

  return (
    <div className="flex flex-col gap-3">
      <SectionRouteTabs
        aria-label="Task status"
        variant="underline"
        tabs={tabs}
        activeHref={hrefFor(status)}
        className="shrink-0 border-b border-line"
      />
      <div className="overflow-x-auto rounded-[20px] border border-line bg-surface">
        <div role="table" aria-label="Tasks" className="flex min-w-[760px] flex-col">
          <div
            role="row"
            className="flex min-h-12 items-center gap-6 bg-surface-card px-3 py-3.5 text-sm/[18px] font-semibold text-label-tertiary"
          >
            <span role="columnheader" className="min-w-0 flex-1 text-label-secondary">
              Task
            </span>
            <span role="columnheader" className="w-[200px] shrink-0">
              Assignee
            </span>
            <span role="columnheader" className="w-[140px] shrink-0">
              Status
            </span>
            <span role="columnheader" className="w-[180px] shrink-0">
              Due date
            </span>
            <span role="columnheader" className="w-[200px] shrink-0">
              <span className="sr-only">Actions</span>
            </span>
          </div>
          {rows.length === 0 ? (
            <p className="border-t border-line px-3 py-4 text-sm/5 font-medium text-label-tertiary">
              {status === "all" ? "No tasks in this stage." : "No tasks here."}
            </p>
          ) : (
            rows.map((task) => (
              <TaskRow
                key={task.uuid}
                task={task}
                today={today}
                canEdit={canEdit}
                onOpen={onOpen}
                onSetStatus={onSetStatus}
                onAssign={onAssign}
                canDelete={canDelete(task)}
                onDelete={onDelete}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function TaskRow({
  task,
  today,
  canEdit,
  onOpen,
  onSetStatus,
  onAssign,
  canDelete,
  onDelete,
}: {
  task: ClaimTaskRead;
  today: string;
  canEdit: boolean;
  onOpen: (task: ClaimTaskRead) => void;
  onSetStatus: (task: ClaimTaskRead, status: ClaimTaskColumn) => void;
  onAssign: (task: ClaimTaskRead, assigneeUuid: string | null, name: string | null) => void;
  canDelete: boolean;
  onDelete: (task: ClaimTaskRead) => void;
}) {
  const column = claimTaskColumn(task);
  const action = claimTaskButtonLabel(task);
  const taskAction = claimTaskAction(task);
  const line =
    taskSubline(task) ??
    (taskAction?.type === "recovery" && taskAction.action === "loss_of_use" && !task.done_at
      ? LOSS_OF_USE_HINT
      : null);
  const name = task.assignee?.full_name ?? null;
  const overdue = isTaskOverdue(task, today);
  const showAction = action !== null && (canEdit || Boolean(task.done_at));

  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

  let assignee: ReactNode = (
    <span
      className={cn(
        "truncate text-sm/5 font-medium",
        name ? "text-label-secondary" : "text-label-tertiary",
      )}
    >
      {name ?? "Unassigned"}
    </span>
  );
  if (canEdit)
    assignee = (
      <AssigneeSelect
        value={task.assignee?.uuid ?? null}
        onChange={(uuid, label) => onAssign(task, uuid, label ?? null)}
        allowNone
        noneLabel="Unassigned"
      >
        <button
          type="button"
          aria-label={`Assignee of ${task.title}: ${name ?? "Unassigned"}. Change`}
          className="flex min-w-0 cursor-pointer rounded-md text-left hover:underline"
          onClick={stop}
        >
          {assignee}
        </button>
      </AssigneeSelect>
    );

  return (
    <div
      role="row"
      className="flex cursor-pointer flex-col border-t border-line p-3 hover:bg-surface-card/60"
      onClick={() => onOpen(task)}
    >
      <div className="flex items-center gap-6">
        <div role="cell" className="flex min-w-0 flex-1 flex-col gap-1">
          <p
            className={cn(
              "text-sm/5 font-medium wrap-break-word",
              task.done_at ? "text-label-secondary" : "text-label",
            )}
          >
            {task.title}
          </p>
          {line ? (
            <p className="text-xs/4 font-medium wrap-break-word text-label-secondary">{line}</p>
          ) : null}
          {task.optional ? (
            <span className={cn(chipClass, "self-start bg-surface-card text-label-secondary")}>
              Optional
            </span>
          ) : null}
        </div>
        <div role="cell" className="flex w-[200px] shrink-0 items-center">
          {assignee}
        </div>
        <div role="cell" className="flex w-[140px] shrink-0 items-center">
          <span className={cn(chipClass, "bg-surface-card px-1.5 text-label")}>
            {STATUS_LABEL[column]}
            {column === "done" ? (
              <IconCheck className="size-3.5 text-accent-green" aria-hidden />
            ) : column === "in_progress" ? (
              <IconClock className="size-3.5 text-accent-orange" aria-hidden />
            ) : null}
          </span>
        </div>
        <div role="cell" className="flex w-[180px] shrink-0 items-center">
          {task.due_date ? (
            overdue ? (
              <span className="text-xs/4 font-medium text-accent-red">
                {formatShortDate(task.due_date)} • {overdueText(task.due_date, today)}
              </span>
            ) : (
              <span className="text-sm/5 font-medium text-label-secondary">
                {formatShortDate(task.due_date)}
              </span>
            )
          ) : (
            <span className="text-sm/5 font-medium text-label-tertiary">—</span>
          )}
        </div>
        <div role="cell" className="flex w-[200px] shrink-0 items-center justify-end gap-2">
          {showAction ? (
            <Button
              type="button"
              variant="outline"
              className="h-[30px] rounded-xl border-line px-3 text-[13px] text-primary shadow-none"
              onClick={(event) => {
                stop(event);
                onOpen(task);
              }}
            >
              {action}
            </Button>
          ) : null}
          {canEdit ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`More actions for ${task.title}`}
                  className={rowButtonClass}
                  onClick={stop}
                >
                  <IconDotsVertical className="size-4" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              {/* A portal, but React bubbles its clicks to the row. */}
              <DropdownMenuContent align="end" className="w-52" onClick={stop}>
                {CLAIM_TASK_COLUMNS.map(({ id }) => (
                  <DropdownMenuItem
                    key={id}
                    disabled={id === column}
                    onSelect={() => onSetStatus(task, id)}
                  >
                    {id === "done" ? "Mark done" : `Move to ${STATUS_LABEL[id].toLowerCase()}`}
                  </DropdownMenuItem>
                ))}
                {canDelete ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-accent-red focus:text-accent-red"
                      onSelect={() => onDelete(task)}
                    >
                      Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>
    </div>
  );
}
