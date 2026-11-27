/**
 * The task board's List view (Figma "Taskboard View 2", 7209:86774): the same
 * cards as the board, as one table. Pure pieces — which view, which status tab,
 * what each tab filters by, the order, and the due cell's text.
 */
import type { TaskRead } from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import { formatTaskDate } from "./dates";
import type { TaskBoardOrder, TaskBoardScope } from "./scope";

/** Board (the kanban) or List (the table). */
export const TASK_BOARD_VIEWS = ["board", "list"] as const;
export type TaskBoardView = (typeof TASK_BOARD_VIEWS)[number];

/** `?view=list`; absent = the board. */
export const VIEW_PARAM = "view";

/**
 * The `?view=` value. Only `list` is the list: anything else is the board —
 * including `?view=private|public` from bookmarks made while the param still
 * held the old Private / Public tab.
 */
export function parseViewParam(value: string | null | undefined): TaskBoardView {
  return value === "list" ? "list" : "board";
}

/** The List view's status tabs, in the design's order. */
export const TASK_LIST_STATUSES = ["all", "todo", "in_progress", "overdue", "done"] as const;
export type TaskListStatus = (typeof TASK_LIST_STATUSES)[number];

export const TASK_LIST_STATUS_LABEL: Record<TaskListStatus, string> = {
  all: "All",
  todo: "To do",
  in_progress: "In progress",
  overdue: "Overdue",
  done: "Done",
};

/** `?status=todo|in_progress|overdue|done`; absent = All. */
export const STATUS_PARAM = "status";

/** The `?status=` value; absent or unknown = `all`. */
export function parseListStatusParam(value: string | null | undefined): TaskListStatus {
  return TASK_LIST_STATUSES.includes(value as TaskListStatus) ? (value as TaskListStatus) : "all";
}

/**
 * The board's scope narrowed by a status tab. To do / In progress / Done are
 * the card's `state_category`, the backend's computed column category
 * (`column.category` itself isn't filterable on tasks); Overdue is the
 * `due_bucket` the toolbar's "Overdue"
 * toggle also writes — the tab wins over a "Due soon" toggle that is on (one
 * `due_bucket` value per request). All adds nothing.
 */
export function listStatusScope(scope: TaskBoardScope, status: TaskListStatus): TaskBoardScope {
  switch (status) {
    case "all":
      return scope;
    case "overdue":
      return { ...scope, dueBucket: "overdue" };
    default:
      return {
        ...scope,
        filters:
          mergeFiltersJson(
            scope.filters ?? undefined,
            JSON.stringify({ state_category: { $eq: status } }),
          ) ?? null,
      };
  }
}

/**
 * The list's order. The board's hand-made `position` is per column and means
 * nothing across one flat list, so the list goes by due date (soonest first);
 * "By priority" puts urgent first, then by due date.
 */
export function listSort(order: TaskBoardOrder): string {
  return order === "priority" ? "priority_rank:desc,due_date:asc" : "due_date:asc";
}

/** The Due date cell: the date, and — once overdue — by how much. */
export interface TaskListDue {
  /** "17 Oct" (the board's date format), `—` without a due date. */
  date: string;
  /** "1 day overdue" while `due_bucket` is overdue; `null` otherwise. */
  overdue: string | null;
}

/**
 * The due cell from the backend's own reading (`due_bucket`, `overdue_days`,
 * else its `due_label`) — the board never works out "overdue" from the date.
 */
export function listDue(
  task: Pick<TaskRead, "due_date" | "due_bucket" | "overdue_days" | "due_label">,
): TaskListDue {
  const date = formatTaskDate(task.due_date);
  if (task.due_bucket !== "overdue") return { date, overdue: null };
  const days = task.overdue_days;
  const overdue =
    days != null && days > 0
      ? `${days} ${days === 1 ? "day" : "days"} overdue`
      : task.due_label?.trim() || "Overdue";
  return { date, overdue };
}
