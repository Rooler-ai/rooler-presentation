/**
 * Task board TanStack Query key factory — the feature's public cache contract.
 *
 * `lists` covers everything a write can change on the board: the header
 * (columns + counts) and every column's cards, for every scope. One
 * invalidation of it refreshes whatever board is on screen.
 */
import type { QueryScope } from "@/shared/api/create-query-keys";
import type { TaskBoardScope } from "../model/scope";

/* The header counts cards, in whatever order — reordering a board must not refetch it. */
const boardScope = ({ order: _order, ...filterScope }: TaskBoardScope) => filterScope;

export const taskBoardKeys = {
  all: (scopeKey: QueryScope) => ["task-board", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...taskBoardKeys.all(scopeKey), "list"] as const,
  board: (scopeKey: QueryScope, scope: TaskBoardScope) =>
    [...taskBoardKeys.lists(scopeKey), "board", boardScope(scope)] as const,
  /** `GET /tasks/counts` grouped by one field — under `lists`, so every card write refreshes it. */
  counts: (scopeKey: QueryScope, scope: TaskBoardScope, groupBy: string) =>
    [...taskBoardKeys.lists(scopeKey), "counts", boardScope(scope), groupBy] as const,
  /** A column agent's choices: the caller's custom agents, the Rooler tool areas. */
  agents: (scopeKey: QueryScope) => [...taskBoardKeys.all(scopeKey), "agents"] as const,
  agentOptions: (scopeKey: QueryScope) =>
    [...taskBoardKeys.all(scopeKey), "agent-options"] as const,
  /** Every column's cards, every scope — what a card edit patches in place. */
  columns: (scopeKey: QueryScope) => [...taskBoardKeys.lists(scopeKey), "column"] as const,
  columnTasks: (scopeKey: QueryScope, scope: TaskBoardScope, columnUuid: string) =>
    [...taskBoardKeys.columns(scopeKey), scope, columnUuid] as const,
  /**
   * The List view's rows — one flat list under the scope (status tab included).
   * A sibling of `columns`, not under it: the column patches assume the
   * `ColumnTasks` shape, and these are infinite pages.
   */
  listRows: (scopeKey: QueryScope, scope: TaskBoardScope) =>
    [...taskBoardKeys.lists(scopeKey), "rows", scope] as const,
  task: (scopeKey: QueryScope, taskUuid: string) =>
    [...taskBoardKeys.all(scopeKey), "task", taskUuid] as const,
  /** Under `task`, so refreshing a task refreshes its timeline too. */
  timeline: (scopeKey: QueryScope, taskUuid: string) =>
    [...taskBoardKeys.task(scopeKey, taskUuid), "timeline"] as const,
  /** A card's checklist — under `task`, so refreshing the card refreshes it. */
  subtasks: (scopeKey: QueryScope, taskUuid: string) =>
    [...taskBoardKeys.task(scopeKey, taskUuid), "subtasks"] as const,
  /** `GET /tasks/types` — the type registry; not under `lists`, no card write changes it. */
  types: (scopeKey: QueryScope) => [...taskBoardKeys.all(scopeKey), "types"] as const,
  labels: (scopeKey: QueryScope, search = "") =>
    [...taskBoardKeys.all(scopeKey), "labels", search] as const,
  /** The board's columns for a record's tasks board (a record page's Tasks tab). */
  recordColumns: (scopeKey: QueryScope) =>
    [...taskBoardKeys.lists(scopeKey), "record-columns"] as const,
  /** One record's cards (`related_owner_*`) — under `lists`, so every card write refreshes it. */
  recordTasks: (scopeKey: QueryScope, ownerType: string, ownerUuid: string) =>
    [...taskBoardKeys.lists(scopeKey), "record-tasks", ownerType, ownerUuid] as const,
};
