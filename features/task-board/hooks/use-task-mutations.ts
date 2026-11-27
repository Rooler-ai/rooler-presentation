"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";

import type { DepartmentOption } from "@/entities/department";
import { useScopeKey } from "@/shared/tenancy";
import type {
  ColumnSummary,
  TaskBoardRead,
  TaskCreate,
  TaskRead,
  TaskTransitionRequest,
  TaskUpdate,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import {
  moveAnchor,
  moveTaskInColumns,
  type ColumnTasks,
  type TaskPlacement,
} from "../model/column-tasks";
import { compareByPriority } from "../model/priority";
import type { TaskBoardScope } from "../model/scope";
import { parseTransitionRequired, type TransitionRequired } from "../model/transition-error";

/** Puts the server's copy of a card wherever the cache holds it — every column list, and its dialog. */
function cacheTask(queryClient: QueryClient, scopeKey: QueryScope, task: TaskRead) {
  queryClient.setQueriesData<ColumnTasks>({ queryKey: taskBoardKeys.columns(scopeKey) }, (data) =>
    data?.items.some((item) => item.uuid === task.uuid)
      ? { ...data, items: data.items.map((item) => (item.uuid === task.uuid ? task : item)) }
      : data,
  );
  queryClient.setQueryData(taskBoardKeys.task(scopeKey, task.uuid), task);
}

/** The loaded copy of a card — its dialog's, else the one in a column list. */
function cachedTask(queryClient: QueryClient, scopeKey: QueryScope, taskUuid: string) {
  const own = queryClient.getQueryData<TaskRead>(taskBoardKeys.task(scopeKey, taskUuid));
  if (own) return own;
  for (const [, data] of queryClient.getQueriesData<ColumnTasks>({
    queryKey: taskBoardKeys.columns(scopeKey),
  })) {
    const found = data?.items.find((item) => item.uuid === taskUuid);
    if (found) return found;
  }
  return undefined;
}

/**
 * What an edit changes on the card exactly as sent, so it can show before the
 * server answers. Assignees and the department are left out: the payload has
 * their uuids, the card needs their names — a caller that knows them passes
 * `shown` (see `UpdateTaskVariables`).
 */
function instantChanges(payload: TaskUpdate): Partial<TaskRead> {
  return {
    ...(payload.title ? { title: payload.title } : {}),
    ...(payload.description !== undefined ? { description: payload.description } : {}),
    ...(payload.priority ? { priority: payload.priority } : {}),
    ...(payload.start_date !== undefined ? { start_date: payload.start_date } : {}),
    ...(payload.due_date !== undefined ? { due_date: payload.due_date } : {}),
    // `null` clears them, the same as `[]`.
    ...(payload.labels !== undefined ? { labels: payload.labels ?? [] } : {}),
  };
}

export interface UpdateTaskVariables {
  taskUuid: string;
  payload: TaskUpdate;
  /**
   * How the card reads once this lands, for what the payload names only by
   * uuid — `{ department: { uuid, name } }` — so that shows at once too.
   */
  shown?: Partial<TaskRead>;
}

/** After a write: the board (counts, order, who is where) and the card's own timeline. */
function refreshAfterWrite(queryClient: QueryClient, scopeKey: QueryScope, taskUuid?: string) {
  void queryClient.invalidateQueries({ queryKey: taskBoardKeys.lists(scopeKey) });
  if (taskUuid) {
    void queryClient.invalidateQueries({ queryKey: taskBoardKeys.timeline(scopeKey, taskUuid) });
  }
}

/** After a write that changes the card itself (its steps, its proposals): it and the board. */
function refreshTask(queryClient: QueryClient, scopeKey: QueryScope, taskUuid: string) {
  void queryClient
    .invalidateQueries({ queryKey: taskBoardKeys.task(scopeKey, taskUuid) })
    .catch(logger.captureException);
  refreshAfterWrite(queryClient, scopeKey);
}

/**
 * Add a card. It lands at the bottom of its column; its company is the form's
 * pick, or none — an organization-wide card.
 */
export function useCreateTaskMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "create"],
    mutationFn: (body: TaskCreate) => taskBoardApi.createTask(body),
    onError: (error) => showApiErrorToast(error, "Could not create the task."),
    onSuccess: (task, body) => {
      queryClient.setQueryData(taskBoardKeys.task(scopeKey, task.uuid), task);
      refreshAfterWrite(queryClient, scopeKey);
      // A label typed here is a suggestion on every other card now.
      if (body.labels?.length) {
        void queryClient.invalidateQueries({ queryKey: taskBoardKeys.labels(scopeKey) });
      }
    },
  });
}

/**
 * Edit a card (everything but its column and place — that is a move). The
 * change shows at once and is put back if the PATCH fails.
 * The PATCH answers with the whole card, which replaces the cached one, so an
 * edit that closes on success never shows the old value while the board
 * refetches.
 */
export function useUpdateTaskMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "update"],
    mutationFn: ({ taskUuid, payload }: UpdateTaskVariables) =>
      taskBoardApi.updateTask(taskUuid, payload),
    onMutate: async ({ taskUuid, payload, shown }) => {
      const changes = { ...instantChanges(payload), ...shown };
      if (Object.keys(changes).length === 0) return undefined;
      // A refetch in flight would put the old value back over the new one.
      await queryClient.cancelQueries({ queryKey: taskBoardKeys.all(scopeKey) });
      const before = cachedTask(queryClient, scopeKey, taskUuid);
      if (before) cacheTask(queryClient, scopeKey, { ...before, ...changes });
      return { before };
    },
    onSuccess: (task) => cacheTask(queryClient, scopeKey, task),
    onError: (error, _variables, context) => {
      // Only this card goes back — what it was before the edit showed.
      if (context?.before) cacheTask(queryClient, scopeKey, context.before);
      showApiErrorToast(error, "Could not update the task.");
    },
    onSettled: (_task, _error, { taskUuid, payload }) => {
      refreshAfterWrite(queryClient, scopeKey, taskUuid);
      if (payload.labels !== undefined) {
        void queryClient.invalidateQueries({ queryKey: taskBoardKeys.labels(scopeKey) });
      }
    },
  });
}

export interface MoveTaskVariables {
  taskUuid: string;
  to: ColumnSummary;
  /** Where it was dropped among the loaded cards; `{null, null}` = the bottom. */
  placement: TaskPlacement;
}

/**
 * A typed task's drop that needs a transition form first (the move's 422 with
 * `to_state`). The card stays where it was dropped until the form is sent or
 * cancelled — `rollback` puts it back.
 */
export interface PendingTransition extends MoveTaskVariables {
  required: TransitionRequired;
  /** Puts back what the drop changed on screen — the form was cancelled. */
  rollback: () => void;
}

export interface MoveTaskOptions {
  /**
   * Called instead of the failure toast and the snap-back when a typed task's
   * move needs fields (`reason`, …) — the caller opens the transition form.
   * Without it such a 422 fails like any other.
   */
  onTransitionRequired?: (pending: PendingTransition) => void;
}

interface MoveContext {
  before: Map<string, ColumnTasks>;
  changed: string[];
  board: TaskBoardRead | undefined;
  previousTask: TaskRead | undefined;
}

/** Undoes `onMutate`: only the columns this move touched — never another card's move that landed since. */
function restoreMove(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  scope: TaskBoardScope,
  taskUuid: string,
  context: MoveContext | undefined,
) {
  if (context?.previousTask) {
    queryClient.setQueryData(taskBoardKeys.task(scopeKey, taskUuid), context.previousTask);
  }
  for (const columnUuid of context?.changed ?? []) {
    queryClient.setQueryData(
      taskBoardKeys.columnTasks(scopeKey, scope, columnUuid),
      context?.before.get(columnUuid),
    );
  }
  if (context?.board) {
    queryClient.setQueryData(taskBoardKeys.board(scopeKey, scope), context.board);
  }
}

/**
 * Move a card to a column, or to another place in its own (`POST /move` with
 * an anchor card — never an index, the board sees only a page of the column).
 * The cache of `scope`'s board is changed first, so the card sits where it was
 * dropped with its column's count following; a failed move puts both columns
 * back, which is what snaps the card home.
 *
 * A typed task dropped into a column of another category runs the transition
 * into it; one that needs fields answers 422 with `to_state` — then, with
 * `onTransitionRequired`, the card stays put and the caller collects them.
 */
export function useMoveTaskMutation(scope: TaskBoardScope, options: MoveTaskOptions = {}) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const { onTransitionRequired } = options;
  /* The 422 that hands the move over to the transition form. */
  const transitionRequired = (error: unknown) =>
    onTransitionRequired ? parseTransitionRequired(error) : null;

  return useMutation({
    mutationKey: ["task-board", "task", "move"],
    mutationFn: ({ taskUuid, to, placement }: MoveTaskVariables) =>
      taskBoardApi.moveTask(taskUuid, { column_uuid: to.uuid, ...moveAnchor(placement) }),
    onMutate: async ({ taskUuid, to, placement }): Promise<MoveContext> => {
      await queryClient.cancelQueries({ queryKey: taskBoardKeys.lists(scopeKey) });
      const boardKey = taskBoardKeys.board(scopeKey, scope);
      const board = queryClient.getQueryData<TaskBoardRead>(boardKey);
      const before = new Map<string, ColumnTasks>();
      for (const column of board?.columns ?? []) {
        const data = queryClient.getQueryData<ColumnTasks>(
          taskBoardKeys.columnTasks(scopeKey, scope, column.uuid),
        );
        if (data) before.set(column.uuid, data);
      }
      // The card's dialog reads its own copy — it follows the move at once too.
      const taskKey = taskBoardKeys.task(scopeKey, taskUuid);
      const previousTask = queryClient.getQueryData<TaskRead>(taskKey);
      if (previousTask)
        queryClient.setQueryData<TaskRead>(taskKey, { ...previousTask, column: to });

      const after = moveTaskInColumns(
        before,
        taskUuid,
        to,
        placement,
        // Ordered by priority, the column stays so after the drop (the server
        // keeps the dropped position for the other view).
        scope.order === "priority" ? compareByPriority : undefined,
      );
      if (!after) return { before, changed: [], board: undefined, previousTask };

      const changed: string[] = [];
      for (const [columnUuid, data] of after) {
        if (data === before.get(columnUuid)) continue;
        changed.push(columnUuid);
        queryClient.setQueryData(taskBoardKeys.columnTasks(scopeKey, scope, columnUuid), data);
      }
      if (board) {
        queryClient.setQueryData<TaskBoardRead>(boardKey, {
          ...board,
          columns: board.columns.map((column) => {
            const was = before.get(column.uuid);
            const now = after.get(column.uuid);
            return was && now && was.total !== now.total
              ? {
                  ...column,
                  task_count: Math.max(0, (column.task_count ?? 0) + now.total - was.total),
                }
              : column;
          }),
        });
      }
      return { before, changed, board, previousTask };
    },
    onSuccess: (task) => cacheTask(queryClient, scopeKey, task),
    onError: (error, variables, context) => {
      const required = transitionRequired(error);
      if (required && onTransitionRequired) {
        // The card waits where it was dropped while the form is open.
        onTransitionRequired({
          ...variables,
          required,
          rollback: () => {
            restoreMove(queryClient, scopeKey, scope, variables.taskUuid, context);
            refreshAfterWrite(queryClient, scopeKey, variables.taskUuid);
          },
        });
        return;
      }
      restoreMove(queryClient, scopeKey, scope, variables.taskUuid, context);
      showApiErrorToast(error, "Could not move the task.");
    },
    onSettled: (_task, error, { taskUuid }) => {
      // Refetching now would snap the card back under the open transition form.
      if (error && transitionRequired(error)) return;
      refreshAfterWrite(queryClient, scopeKey, taskUuid);
    },
  });
}

export interface TransitionTaskVariables {
  taskUuid: string;
  request: TaskTransitionRequest;
  /**
   * After a drag: the column and place it was dropped at. The transition settles
   * the category and the backend puts the card in that category's first column
   * (unless it already sits in one of it) — this then places it where it was dropped.
   */
  dropAt?: { to: ColumnSummary; placement: TaskPlacement };
}

/**
 * Run one named transition of a typed task (`POST /tasks/{uuid}/transition`) —
 * a drag's transition form, or a "Dismiss" button in the card's dialog. The
 * caller's form shows the failure (field errors or a toast), so there is no
 * `onError` here.
 */
export function useTransitionTaskMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "transition"],
    mutationFn: async ({ taskUuid, request, dropAt }: TransitionTaskVariables) => {
      const task = await taskBoardApi.transitionTask(taskUuid, request);
      if (!dropAt) return task;
      const anchor = moveAnchor(dropAt.placement);
      const anchored = Object.keys(anchor).length > 0;
      if (task.column.uuid === dropAt.to.uuid && !anchored) return task;
      try {
        // Same category now, so this is a free move — the person's placement wins.
        return await taskBoardApi.moveTask(taskUuid, { column_uuid: dropAt.to.uuid, ...anchor });
      } catch (error) {
        // The transition stands; only the exact place did not take. The refetch shows where it is.
        logger.captureException(error, { source: "task-board/transition-place" });
        showApiErrorToast(
          error,
          "The task was updated but could not be placed where it was dropped.",
        );
        return task;
      }
    },
    onSuccess: (task) => cacheTask(queryClient, scopeKey, task),
    onSettled: (_task, _error, { taskUuid }) => refreshAfterWrite(queryClient, scopeKey, taskUuid),
  });
}

/** Approve or reject a column agent's proposal on a card. */
export function useTaskProposalMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "proposal"],
    mutationFn: ({
      taskUuid,
      proposalUuid,
      decision,
    }: {
      taskUuid: string;
      proposalUuid: string;
      decision: "approve" | "reject";
    }) =>
      decision === "approve"
        ? taskBoardApi.approveProposal(taskUuid, proposalUuid)
        : taskBoardApi.rejectProposal(taskUuid, proposalUuid),
    onSuccess: (_data, { decision }) =>
      showSuccessToast(decision === "approve" ? "Proposal approved" : "Proposal rejected"),
    onError: (error, { decision }) =>
      showApiErrorToast(
        error,
        decision === "approve"
          ? "Could not approve the proposal."
          : "Could not reject the proposal.",
      ),
    onSettled: (_data, _error, { taskUuid }) => refreshTask(queryClient, scopeKey, taskUuid),
  });
}

export interface TaskActionVariables {
  taskUuid: string;
  method: string;
  path: string;
  body: Record<string, unknown>;
}

/**
 * A `call_action` next step: the record's own endpoint the step names, with
 * the fields it asked for. The backend ticks the step once it sees the fact,
 * so the card (and the board) is read again after it. The caller's form shows
 * the failure.
 */
export function useTaskActionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "step-action"],
    mutationFn: ({ method, path, body }: TaskActionVariables) =>
      taskBoardApi.callTaskAction(method, path, body),
    onSettled: (_data, _error, { taskUuid }) => refreshTask(queryClient, scopeKey, taskUuid),
  });
}

/**
 * Send a card to a department (`POST /tasks/{uuid}/promote`). Unlike setting
 * the department in the rail, this restarts the card's escalation clock — it is
 * "nobody took it for a day" from now on — and its activity says "Sent to …".
 */
export function usePromoteTaskMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "promote"],
    mutationFn: ({ taskUuid, department }: { taskUuid: string; department: DepartmentOption }) =>
      taskBoardApi.promoteTask(taskUuid, { department_uuid: department.uuid }),
    onSuccess: (task, { department }) => {
      cacheTask(queryClient, scopeKey, task);
      showSuccessToast(`Sent to ${task.department?.name ?? department.name}`);
    },
    onError: (error) => showApiErrorToast(error, "Could not send the task."),
    onSettled: (_task, _error, { taskUuid }) => refreshAfterWrite(queryClient, scopeKey, taskUuid),
  });
}

/** Archive a card (it leaves every list until "Show archived" is on), or bring it back. */
export function useArchiveTaskMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "archive"],
    mutationFn: ({ taskUuid, archived }: { taskUuid: string; archived: boolean }) =>
      archived ? taskBoardApi.archiveTask(taskUuid) : taskBoardApi.unarchiveTask(taskUuid),
    onSuccess: (task, { archived }) => {
      cacheTask(queryClient, scopeKey, task);
      showSuccessToast(archived ? "Task archived" : "Task unarchived");
    },
    onError: (error, { archived }) =>
      showApiErrorToast(
        error,
        archived ? "Could not archive the task." : "Could not unarchive the task.",
      ),
    onSettled: (_task, _error, { taskUuid }) => refreshAfterWrite(queryClient, scopeKey, taskUuid),
  });
}

/** Remove a card for good. */
export function useDeleteTaskMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "delete"],
    mutationFn: (taskUuid: string) => taskBoardApi.deleteTask(taskUuid),
    onError: (error) => showApiErrorToast(error, "Could not delete the task."),
    onSuccess: (_data, taskUuid) => {
      // Dropped, not refreshed: a stale copy would reopen from a `?task=` link
      // as if the card were still there, since a failed refetch keeps the data.
      queryClient.removeQueries({ queryKey: taskBoardKeys.task(scopeKey, taskUuid) });
      refreshAfterWrite(queryClient, scopeKey);
    },
  });
}

/** Comment on a card — a note on the Notes API, shown in the card's timeline. */
export function useAddTaskCommentMutation(taskUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["task-board", "task", "comment"],
    mutationFn: (content: string) => taskBoardApi.addComment(taskUuid, content),
    onError: (error) => showApiErrorToast(error, "Could not post the comment."),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: taskBoardKeys.timeline(scopeKey, taskUuid) }),
  });
}
