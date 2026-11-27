"use client";

import { type ComponentProps, useEffect, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { GridTable, gridTableHeadCellClass } from "@/shared/ui/grid-table";
import { EntitySelect, DateField } from "@/shared/ui";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";
import { StatusSelector, type StatusOption } from "@/shared/ui/status-selector";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { TaskStatus } from "@/shared/api/generated/models";

/* Inline controls sit where the design's static text sits: no chrome of their
   own, the row's 44px height, and the cell's typography. */
const compactField = "h-8 border-none px-1 shadow-none text-sm/5 font-medium";

/**
 * Header cell of the Figma task-lines table (3267:72383): 44px, 12px side
 * padding. NOT `dataGridHeaderCellBase` — that is the 36px / `!px-2` grid of
 * the list tables, and its `!important` padding would win over ours.
 */
const headCell = gridTableHeadCellClass;

/**
 * Task lifecycle (API `TaskStatus` enum: todo / in_progress / done). One token
 * class per status paints both the dropdown dot (`color`) and the pill label
 * (`textClass`) — no hex, per the design-token rule.
 */
export const TASK_STATUS_OPTIONS: StatusOption[] = [
  {
    value: TaskStatus.todo,
    label: "To do",
    color: "text-label-secondary",
    textClass: "text-label-secondary",
  },
  {
    value: TaskStatus.in_progress,
    label: "In Progress",
    color: "text-accent-orange",
    textClass: "text-accent-orange",
  },
  {
    value: TaskStatus.done,
    label: "Done",
    color: "text-accent-green",
    textClass: "text-accent-green",
  },
];

/**
 * The optional columns. No / Status / Name / Description always render (the
 * Figma set, 3267:72383, minus "Step" which has no backing field); Assignee
 * and Due are the fields the API carries beyond that design and are on by
 * default — this table is the only place they can be edited.
 */
export type TaskChecklistOptionalColumn = "assignee" | "due";
const ALL_OPTIONAL_COLUMNS: TaskChecklistOptionalColumn[] = ["assignee", "due"];

/** Minimal shape a checklist row needs — shared by Issue & Maintenance tasks. */
export interface TaskChecklistItem {
  uuid: string;
  title: string;
  note?: string | null;
  status: TaskStatus;
  assignee?: { uuid: string; full_name?: string | null } | null;
  due_date?: string | null;
  display_order: number;
}

/** Fields a row can patch — maps onto both features' task-update DTOs. */
export interface TaskChecklistPatch {
  title?: string;
  note?: string | null;
  status?: TaskStatus;
  assignee_uuid?: string | null;
  due_date?: string | null;
}

export interface TaskChecklistSectionProps {
  tasks: TaskChecklistItem[];
  onCreate: (input: { title: string; display_order: number }) => void;
  onUpdate: (taskUuid: string, patch: TaskChecklistPatch) => void;
  /** Asked once per click; the consumer owns any confirmation dialog. */
  onDelete: (taskUuid: string) => void;
  isCreating?: boolean;
  /** Section heading. */
  heading?: string;
  addPlaceholder?: string;
  statusOptions?: StatusOption[];
  /**
   * Viewer cannot change task lines: the add row and the delete column are
   * hidden (never disabled — the RBAC rule) and every cell renders as text.
   */
  readOnly?: boolean;
  /** Which optional columns to show; defaults to both. See {@link TaskChecklistOptionalColumn}. */
  columns?: TaskChecklistOptionalColumn[];
  /** The "1/2 done" counter beside the heading (not in the Figma task-lines card). */
  showDoneCount?: boolean;
}

/**
 * Reusable inline task-lines table (No / Status / Name / Assignee / Due /
 * Description + add/delete) in the design-refresh grid idiom: 44px header on
 * `bg-surface-secondary`, 44px rows, `line` grid lines, status as an outline
 * pill. Decoupled from any feature: the consumer wires its own
 * create/update/delete mutations via callbacks. Used by Fleet Issues and Fleet
 * Maintenance detail views.
 *
 * Supplies no card of its own — the caller's section provides `bg-surface`
 * and padding — so it fits both a load-details panel and a plain page block.
 */
export function TaskChecklistSection({
  tasks,
  onCreate,
  onUpdate,
  onDelete,
  isCreating = false,
  heading = "Task lines",
  addPlaceholder = "Add a task line…",
  statusOptions = TASK_STATUS_OPTIONS,
  readOnly = false,
  columns = ALL_OPTIONAL_COLUMNS,
  showDoneCount = true,
}: TaskChecklistSectionProps) {
  const [title, setTitle] = useState("");

  const sorted = [...tasks].sort((a, b) => a.display_order - b.display_order);
  const done = tasks.filter((t) => t.status === TaskStatus.done).length;
  const showAssignee = columns.includes("assignee");
  const showDue = columns.includes("due");
  const columnCount = 4 + Number(showAssignee) + Number(showDue) + (readOnly ? 0 : 1);

  const add = () => {
    const value = title.trim();
    if (!value) return;
    onCreate({ title: value, display_order: tasks.length });
    setTitle("");
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center gap-3">
        <h2 className="text-lg/6 font-semibold text-label">{heading}</h2>
        {showDoneCount && tasks.length > 0 ? (
          <span className="text-sm/5 tabular-nums text-label-tertiary">
            {done}/{tasks.length} done
          </span>
        ) : null}
      </div>

      {/* `overflow-x-auto` is an INNER scroller: below `min-w` the table
          scrolls sideways instead of squeezing its columns into each other.
          Only the narrow columns carry a fixed width (No, Status, Due,
          delete); Name / Assignee / Description have none, so `table-fixed`
          splits whatever is left three ways — never less than ~150px each at
          the minimum. Popovers (status, assignee, calendar) are portaled, so
          the scroller cannot clip them. No `overflow-hidden`: corner cells are
          rounded by hand instead. */}
      <GridTable minWidth="min-w-[820px]">
        <TableHeader className="bg-surface-secondary">
          <TableRow className="border-line hover:bg-transparent">
            <TableHead className={cn(headCell, "w-14 text-center")}>No</TableHead>
            <TableHead className={cn(headCell, "w-[132px]")}>Status</TableHead>
            <TableHead className={headCell}>Name</TableHead>
            {showAssignee ? <TableHead className={headCell}>Assignee</TableHead> : null}
            {showDue ? <TableHead className={cn(headCell, "w-[132px]")}>Due</TableHead> : null}
            <TableHead className={headCell}>Description</TableHead>
            {readOnly ? null : <TableHead className="h-11 w-10 px-0" />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((task, index) => (
            <TaskRow
              key={task.uuid}
              index={index + 1}
              task={task}
              statusOptions={statusOptions}
              readOnly={readOnly}
              showAssignee={showAssignee}
              showDue={showDue}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
          {sorted.length === 0 ? (
            <TableRow className="border-line hover:bg-transparent">
              <TableCell
                colSpan={columnCount}
                className="h-11 px-4 py-0 text-center text-sm/5 text-label-secondary"
              >
                No task lines yet.
              </TableCell>
            </TableRow>
          ) : null}
          {readOnly ? null : (
            <TableRow className="border-line hover:bg-transparent">
              <TableCell className="h-11 px-3 py-0" />
              <TableCell colSpan={columnCount - 1} className="h-11 px-2 py-0">
                <div className="flex items-center gap-2">
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") add();
                    }}
                    placeholder={addPlaceholder}
                    className="h-8 border-none px-2 shadow-none"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8 shrink-0"
                    onClick={add}
                    disabled={!title.trim() || isCreating}
                    aria-label="Add task line"
                  >
                    <IconPlus className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </GridTable>
    </section>
  );
}

interface TaskRowProps {
  index: number;
  task: TaskChecklistItem;
  statusOptions: StatusOption[];
  readOnly: boolean;
  showAssignee: boolean;
  showDue: boolean;
  onUpdate: (taskUuid: string, patch: TaskChecklistPatch) => void;
  onDelete: (taskUuid: string) => void;
}

const bodyCell = "h-11 overflow-hidden px-4 py-0 text-sm/5 font-medium text-label";

function TaskRow({
  index,
  task,
  statusOptions,
  readOnly,
  showAssignee,
  showDue,
  onUpdate,
  onDelete,
}: TaskRowProps) {
  const isDone = task.status === TaskStatus.done;
  const statusOption = statusOptions.find((option) => option.value === task.status);
  const dueValue = task.due_date ? task.due_date.slice(0, 10) : "";

  if (readOnly) {
    return (
      <TableRow className="border-line hover:bg-transparent">
        <TableCell className={cn(bodyCell, "text-center tabular-nums")}>{index}</TableCell>
        <TableCell className={bodyCell}>
          {statusOption ? (
            <OutlineStatusBadge
              label={statusOption.label}
              wide
              className={statusOption.textClass}
            />
          ) : (
            task.status
          )}
        </TableCell>
        <TableCell
          className={cn(bodyCell, "truncate", isDone && "text-label-secondary line-through")}
        >
          {task.title}
        </TableCell>
        {showAssignee ? (
          <TableCell className={cn(bodyCell, "truncate")}>
            {task.assignee?.full_name ?? (task.assignee ? "Assigned" : "—")}
          </TableCell>
        ) : null}
        {showDue ? (
          <TableCell className={cn(bodyCell, "tabular-nums")}>
            {dueValue ? formatDate(dueValue) : "—"}
          </TableCell>
        ) : null}
        <TableCell className={cn(bodyCell, "truncate")}>{task.note?.trim() || "—"}</TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow className="group border-line">
      <TableCell className={cn(bodyCell, "text-center tabular-nums")}>{index}</TableCell>
      <TableCell className={cn(bodyCell, "px-3")}>
        <StatusSelector
          variant="pill"
          value={task.status}
          onChange={(v) => onUpdate(task.uuid, { status: v as TaskStatus })}
          options={statusOptions}
        />
      </TableCell>
      <TableCell className={cn(bodyCell, "px-3")}>
        <CommitOnBlurInput
          value={task.title}
          allowEmpty={false}
          onCommit={(next) => onUpdate(task.uuid, { title: next })}
          aria-label="Task line name"
          className={cn(compactField, isDone && "text-label-secondary line-through")}
        />
      </TableCell>
      {showAssignee ? (
        <TableCell className={cn(bodyCell, "px-3")}>
          <EntitySelect
            entityType="user"
            value={task.assignee?.uuid ?? null}
            onChange={(uuid) => onUpdate(task.uuid, { assignee_uuid: uuid })}
            allowNone
            placeholder="—"
            className={compactField}
          />
        </TableCell>
      ) : null}
      {showDue ? (
        <TableCell className={cn(bodyCell, "px-3")}>
          <DateField
            value={dueValue}
            onChange={(v) => onUpdate(task.uuid, { due_date: v || null })}
            placeholder="—"
            className={compactField}
          />
        </TableCell>
      ) : null}
      <TableCell className={cn(bodyCell, "px-3")}>
        <CommitOnBlurInput
          value={task.note ?? ""}
          allowEmpty
          onCommit={(next) => onUpdate(task.uuid, { note: next || null })}
          placeholder="—"
          aria-label="Task line description"
          className={compactField}
        />
      </TableCell>
      <TableCell className="h-11 px-0 py-0 text-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-label-tertiary opacity-0 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
          aria-label="Delete task line"
          onClick={() => onDelete(task.uuid)}
        >
          <IconTrash01 className="size-4" aria-hidden="true" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

interface CommitOnBlurInputProps extends Omit<
  ComponentProps<typeof Input>,
  "value" | "onChange" | "onBlur"
> {
  value: string;
  /** Whether an emptied field is a legitimate commit (description) or reverts (name). */
  allowEmpty: boolean;
  onCommit: (next: string) => void;
}

/** Text cell that holds a local draft and commits on blur / Enter only when changed. */
function CommitOnBlurInput({ value, allowEmpty, onCommit, ...rest }: CommitOnBlurInputProps) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    const next = draft.trim();
    if (!next && !allowEmpty) {
      setDraft(value);
      return;
    }
    if (next !== value) onCommit(next);
  };

  return (
    <Input
      {...rest}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
