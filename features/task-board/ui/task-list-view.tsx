"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import type { TaskRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyColumn, DataGridTable, TruncatedText, useShowCompanyColumn } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconChevronRight, IconDotsVertical } from "@/shared/ui/icons";
import { KanbanCardLabelTags } from "@/shared/ui/kanban-card";
import { QueryFilterError } from "@/shared/ui/query-filters";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";

import { useTaskSubtasksQuery, useToggleSubtaskMutation } from "../hooks";
import {
  listDue,
  STATUS_PARAM,
  TASK_LIST_STATUS_LABEL,
  TASK_LIST_STATUSES,
  type TaskListStatus,
} from "../model";
import { TaskAiChip, TaskPriorityChip, TaskRecordChip } from "./task-chips";
import { TaskDescriptionMarkdown } from "./task-inline-text";
import { TaskMenuItems } from "./task-menu-items";

type Row = TaskRead;

/** Labels drawn by name under a row's title; the rest fold into "+N". */
const MAX_ROW_LABELS = 3;

/** A row with its chip line (Figma 7209:86774: 63px). */
const ROW_HEIGHT = 63;

/** The round 32px buttons at a row's end — the "⋯" and the chevron. */
const rowButtonClass =
  "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-label hover:bg-surface-tertiary data-[state=open]:bg-surface-tertiary";

/**
 * What the row-end cell needs, read through context so opening a row or a
 * menu never rebuilds the columns: the open rows, their toggle, and the menu.
 */
interface TaskListRowsValue {
  isOpen: (uuid: string) => boolean;
  toggle: (uuid: string) => void;
  /** `null` = the caller has no menu (neither `task:update` nor `task:delete`). */
  onDelete: ((task: TaskRead) => void) | null;
}

const TaskListRowsContext = createContext<TaskListRowsValue>({
  isOpen: () => false,
  toggle: () => {},
  onDelete: null,
});

/** A grey bar in a line box of the loaded text's height. */
const bar = (line: "h-5" | "h-6", className: string) => (
  <span aria-hidden className={cn("flex w-full items-center", line)}>
    <Skeleton className={cn("h-3.5 max-w-full rounded-md", className)} />
  </span>
);

const WIDTHS = ["w-[70%]", "w-[45%]", "w-[85%]", "w-[55%]"] as const;
const widthFor = (rowIndex: number): string => WIDTHS[rowIndex % WIDTHS.length] ?? WIDTHS[0];

function TaskCell({ task }: { task: Row }) {
  const labels = task.labels ?? [];
  const hasChips = Boolean(task.related) || Boolean(task.ai_generated) || labels.length > 0;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <TruncatedText
        className={cn(
          "text-sm/5 font-medium text-label",
          task.is_archived && "text-label-secondary",
        )}
      >
        {task.title}
      </TruncatedText>
      {hasChips ? (
        <div className="flex min-w-0 flex-nowrap items-center gap-1 overflow-hidden">
          {task.related ? <TaskRecordChip related={task.related} className="shrink-0" /> : null}
          {task.ai_generated ? <TaskAiChip className="shrink-0" /> : null}
          <KanbanCardLabelTags labels={labels} max={MAX_ROW_LABELS} />
        </div>
      ) : null}
    </div>
  );
}

function DueCell({ task }: { task: Row }) {
  const due = listDue(task);
  if (!due.overdue) {
    return (
      <span
        className={cn(
          "text-sm/5 font-medium",
          task.due_date ? "text-label" : "text-label-tertiary",
        )}
      >
        {due.date}
      </span>
    );
  }
  return (
    <span className="truncate text-xs/4 font-medium text-accent-red">
      {due.date} • {due.overdue}
    </span>
  );
}

/** The row's "⋯" (the card's own menu) and the chevron that opens its panel. */
function RowEndCell({ task }: { task: Row }) {
  const { isOpen, toggle, onDelete } = useContext(TaskListRowsContext);
  const open = isOpen(task.uuid);
  return (
    <div className="flex items-center justify-end gap-2">
      {onDelete ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`More actions for ${task.title}`}
              className={rowButtonClass}
            >
              <IconDotsVertical className="size-4" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          {/* A portal, but React bubbles its clicks to the row: a click between
              the items (padding, the separator) must not open the card. */}
          <DropdownMenuContent
            align="end"
            className="w-56"
            onClick={(event) => event.stopPropagation()}
          >
            <TaskMenuItems task={task} onDelete={() => onDelete(task)} />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Hide" : "Show"} the description and subtasks of ${task.title}`}
        onClick={() => toggle(task.uuid)}
        className={rowButtonClass}
      >
        <IconChevronRight
          aria-hidden
          className={cn(
            "size-4 transition-transform motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      </button>
    </div>
  );
}

/**
 * The List view's columns (Figma 7209:86774): Task (title, then the linked
 * record, the AI mark and the labels) · Company (only under several companies;
 * the design's "Carrier") · Priority · Due date · the row's "⋯" and chevron.
 * The server orders the list — nothing sorts here.
 */
function taskListColumns(showCompany: boolean): ColumnDef<Row>[] {
  return [
    {
      id: "task",
      header: "Task",
      accessorFn: (row) => row.title,
      size: 420,
      minSize: 240,
      enableSorting: false,
      meta: {
        grow: true,
        skeleton: (rowIndex: number) => (
          <span className="flex w-full flex-col gap-1">
            {bar("h-5", widthFor(rowIndex))}
            {bar("h-6", "w-24")}
          </span>
        ),
      },
      cell: ({ row: { original } }) => <TaskCell task={original} />,
    },
    ...(showCompany
      ? [
          companyColumn<Row>((row) => row.company, {
            empty: "organization",
            enableSorting: false,
            size: 180,
          }),
        ]
      : []),
    {
      id: "priority",
      header: "Priority",
      accessorFn: (row) => row.priority ?? "medium",
      size: 140,
      minSize: 110,
      enableSorting: false,
      meta: { skeleton: () => <Skeleton aria-hidden className="h-6 w-20 rounded-lg" /> },
      cell: ({ row: { original } }) => (
        <TaskPriorityChip priority={original.priority ?? "medium"} />
      ),
    },
    {
      id: "due",
      header: "Due date",
      accessorFn: (row) => row.due_date ?? "",
      size: 200,
      minSize: 140,
      enableSorting: false,
      cell: ({ row: { original } }) => <DueCell task={original} />,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      size: 96,
      minSize: 96,
      enableSorting: false,
      enableResizing: false,
      enableHiding: false,
      meta: {
        disableColumnReorder: true,
        skeleton: () => <Skeleton aria-hidden className="ml-auto h-8 w-18 rounded-full" />,
      },
      cell: ({ row: { original } }) => <RowEndCell task={original} />,
    },
  ];
}

const panelBoxClass = "rounded-xl border border-line bg-surface-secondary px-3 py-2";

/** An open row's panel: the description, then the checklist — ticked in place with `task:update`. */
function TaskRowPanel({ task }: { task: Row }) {
  const canUpdate = useCan(PERMISSIONS.TASK_UPDATE);
  const hasSubtasks = (task.subtasks?.total ?? 0) > 0;
  const subtasksQuery = useTaskSubtasksQuery(task.uuid, { enabled: hasSubtasks });
  const toggleSubtask = useToggleSubtaskMutation(task.uuid);
  const description = task.description?.trim() ?? "";
  const subtasks = subtasksQuery.data ?? [];

  if (!description && !hasSubtasks) {
    return (
      <div className="px-2.5 pb-2.5">
        <p className={cn(panelBoxClass, "text-sm/5 font-medium text-label-tertiary")}>
          No description or subtasks
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 px-2.5 pb-2.5">
      {description ? (
        <div className={panelBoxClass}>
          <TaskDescriptionMarkdown markdown={description} />
        </div>
      ) : null}
      {hasSubtasks ? (
        <div className={panelBoxClass}>
          {subtasksQuery.isPending ? (
            <div className="flex justify-center py-1">
              <Spinner className="size-4 text-label-tertiary" />
            </div>
          ) : subtasksQuery.isError ? (
            <CompactErrorFallback
              message="Could not load the subtasks."
              onRetry={() => void subtasksQuery.refetch()}
            />
          ) : (
            <ul aria-label={`Subtasks of ${task.title}`} className="flex flex-col">
              {subtasks.map((subtask) => (
                <li key={subtask.uuid}>
                  <label
                    className={cn(
                      "flex items-center gap-2 py-1 text-sm/5 font-medium text-label",
                      canUpdate && "cursor-pointer",
                      subtask.done && "text-label-secondary line-through",
                    )}
                  >
                    <Checkbox
                      checked={subtask.done}
                      disabled={!canUpdate}
                      onCheckedChange={(state) =>
                        toggleSubtask.mutate({ subtaskUuid: subtask.uuid, done: state === true })
                      }
                      className="border-line shadow-none"
                    />
                    <span className="min-w-0 wrap-break-word">{subtask.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

const renderPanel = (task: Row) => <TaskRowPanel task={task} />;

/**
 * The status tabs over the list (All · To do · In progress · Overdue · Done),
 * links that set `?status=` and keep every other param.
 */
function TaskListStatusTabs({ status }: { status: TaskListStatus }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const hrefFor = useCallback(
    (value: TaskListStatus) => {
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
      TASK_LIST_STATUSES.map((value) => ({
        href: hrefFor(value),
        label: TASK_LIST_STATUS_LABEL[value],
      })),
    [hrefFor],
  );
  return (
    <SectionRouteTabs
      aria-label="Task status"
      variant="underline"
      tabs={tabs}
      activeHref={hrefFor(status)}
      className="shrink-0 border-b border-line"
    />
  );
}

export interface TaskListViewProps {
  /** The list's rows — `useTaskList` under the board's scope with the status tab merged in. */
  list: {
    rows: TaskRead[];
    isPending: boolean;
    isError: boolean;
    error: unknown;
    isFetching: boolean;
    hasNext: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
    refetch: () => unknown;
  };
  status: TaskListStatus;
  /** Anything narrows the list (a filter, search, a toggle, a status tab) — for the empty line. */
  filtered: boolean;
  /** A row was clicked — opens the card's dialog, as a card does on the board. */
  onOpenTask: (task: TaskRead) => void;
  /** Delete was picked in a row's menu; omitted = no menu (no `task:update` / `task:delete`). */
  onDeleteTask?: (task: TaskRead) => void;
}

/**
 * The task board's List view: the status tabs, then every card of the scope in
 * one table (`DataGridTable`, paged as it scrolls). A row opens the card's
 * dialog; its chevron opens the description and the checklist under it; its
 * "⋯" is the card's own menu.
 */
export function TaskListView({
  list,
  status,
  filtered,
  onOpenTask,
  onDeleteTask,
}: TaskListViewProps) {
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => taskListColumns(showCompany), [showCompany]);

  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = useCallback(
    (uuid: string) => setOpen((prev) => ({ ...prev, [uuid]: !prev[uuid] })),
    [],
  );
  const rowsContext = useMemo<TaskListRowsValue>(
    () => ({
      isOpen: (uuid) => Boolean(open[uuid]),
      toggle,
      onDelete: onDeleteTask ?? null,
    }),
    [open, toggle, onDeleteTask],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <TaskListStatusTabs status={status} />
      <TaskListRowsContext.Provider value={rowsContext}>
        <DataGridTable
          tableId="task-board-list"
          columns={columns}
          data={list.rows}
          getRowId={(row) => row.uuid}
          isLoading={list.isPending}
          fetchNextPage={() => void list.fetchNextPage()}
          hasNextPage={list.hasNext}
          isFetchingNextPage={list.isFetchingNextPage}
          estimatedRowHeight={ROW_HEIGHT}
          renderToolbar={() => null}
          hideViewOptions
          // Under an error the banner says it; the empty line would repeat it.
          emptyState={list.isError ? "" : filtered ? "No tasks match this view." : "No tasks yet."}
          renderExpandedRow={renderPanel}
          expandedRowIds={open}
          onRowClick={onOpenTask}
          renderBeforeBody={
            <QueryFilterError
              isError={list.isError}
              error={list.error}
              fallback="Could not load the tasks."
              onRetry={() => void list.refetch()}
              isRetrying={list.isFetching}
            />
          }
        />
      </TaskListRowsContext.Provider>
    </div>
  );
}
