"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  TaskColumnCreate,
  TaskColumnUpdate,
  TaskColumnUpdateAgent,
} from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";

/* Columns belong to the organization (one board, whatever is selected), so
   every scope's board is refreshed and no write names a company. */
function useRefreshBoards() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: taskBoardKeys.lists(scopeKey) });
}

/** Add a column at the right end of the board (`task_column:manage`). */
export function useCreateColumnMutation() {
  const refresh = useRefreshBoards();
  return useMutation({
    mutationKey: ["task-board", "column", "create"],
    mutationFn: (body: TaskColumnCreate) => taskBoardApi.createColumn(body),
    onError: (error) => showApiErrorToast(error, "Could not add the column."),
    onSuccess: refresh,
  });
}

/** Rename a column or change its category — the API keeps `is_done` in step and re-stamps the cards. */
export function useUpdateColumnMutation() {
  const refresh = useRefreshBoards();
  return useMutation({
    mutationKey: ["task-board", "column", "update"],
    mutationFn: ({ columnUuid, payload }: { columnUuid: string; payload: TaskColumnUpdate }) =>
      taskBoardApi.updateColumn(columnUuid, payload),
    onError: (error) => showApiErrorToast(error, "Could not update the column."),
    onSuccess: refresh,
  });
}

/**
 * Set a column's AI agent, or remove it (`agent: null` drops every trigger the
 * column owns). The agent runs as a service identity capped by the permissions
 * of the person who saves it, so the menu offers this only with `task:update`
 * and `ai:chat`. No realtime: the board refetches.
 */
export function useUpdateColumnAgentMutation() {
  const refresh = useRefreshBoards();
  return useMutation({
    mutationKey: ["task-board", "column", "agent"],
    mutationFn: ({ columnUuid, agent }: { columnUuid: string; agent: TaskColumnUpdateAgent }) =>
      taskBoardApi.updateColumn(columnUuid, { agent }),
    onError: (error) => showApiErrorToast(error, "Could not save the column's agent."),
    onSuccess: refresh,
  });
}

/** The board's whole column order, left to right. */
export function useReorderColumnsMutation() {
  const refresh = useRefreshBoards();
  return useMutation({
    mutationKey: ["task-board", "column", "reorder"],
    mutationFn: (columnUuids: string[]) =>
      taskBoardApi.reorderColumns({ column_uuids: columnUuids }),
    onError: (error) => showApiErrorToast(error, "Could not move the column."),
    onSettled: refresh,
  });
}

/**
 * Delete a column, sending its cards to `moveTo`. The target is always named:
 * the column may hold cards this view does not show (archived ones, another
 * company's), and the API refuses to delete a non-empty column without it.
 */
export function useDeleteColumnMutation() {
  const refresh = useRefreshBoards();
  return useMutation({
    mutationKey: ["task-board", "column", "delete"],
    mutationFn: ({ columnUuid, moveTo }: { columnUuid: string; moveTo: string | null }) =>
      taskBoardApi.deleteColumn(columnUuid, moveTo ? { move_to: moveTo } : undefined),
    onError: (error) => showApiErrorToast(error, "Could not delete the column."),
    onSuccess: refresh,
  });
}
