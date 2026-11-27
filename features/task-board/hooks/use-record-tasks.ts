"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { TaskColumnRead, TaskRead } from "@/shared/api/generated/models";
import { taskBoardListTaskColumns } from "@/shared/api/generated/task-board/task-board";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { moveAnchor, type TaskPlacement } from "../model/column-tasks";
import { BOARD_STALE_MS } from "./use-task-board-query";

/** A record's cards fit one page: the API's cap. */
const RECORD_TASKS_LIMIT = 100;

/** The board's columns, in their order (`GET /task-board/columns`), for a record's tasks board. */
export function useRecordTaskColumnsQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.TASK_READ);
  return useQuery({
    queryKey: taskBoardKeys.recordColumns(scopeKey),
    queryFn: async (): Promise<TaskColumnRead[]> =>
      [...(await taskBoardListTaskColumns())].sort((a, b) => a.position - b.position),
    enabled: Boolean(scopeKey) && canRead,
    staleTime: BOARD_STALE_MS,
  });
}

/**
 * One record's cards (`GET /task-board/tasks`, `related_owner_type` +
 * `related_owner_uuid`) in board order — the cards the caller may see. Off
 * without `task:read`.
 */
export function useRecordTasksQuery(ownerType: string, ownerUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.TASK_READ);
  return useQuery({
    queryKey: taskBoardKeys.recordTasks(scopeKey, ownerType, ownerUuid),
    queryFn: async (): Promise<TaskRead[]> => {
      const page = await taskBoardApi.listTasks({
        filters: JSON.stringify({
          related_owner_type: { $eq: ownerType },
          related_owner_uuid: { $eq: ownerUuid },
        }),
        sort: "position:asc",
        limit: RECORD_TASKS_LIMIT,
      });
      return page.items ?? [];
    },
    enabled: Boolean(scopeKey && ownerUuid) && canRead,
    staleTime: BOARD_STALE_MS,
  });
}

/**
 * Move one of a record's cards to a column (the board's own move): it shows
 * there at once and snaps back if the server refuses; the board, the card's
 * dialog and every list refresh after.
 */
export function useMoveRecordTaskMutation(ownerType: string, ownerUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const key = taskBoardKeys.recordTasks(scopeKey, ownerType, ownerUuid);

  return useMutation({
    mutationKey: ["task-board", "task", "record-move"],
    mutationFn: ({
      taskUuid,
      to,
      placement,
    }: {
      taskUuid: string;
      to: TaskColumnRead;
      placement: TaskPlacement;
    }) => taskBoardApi.moveTask(taskUuid, { column_uuid: to.uuid, ...moveAnchor(placement) }),
    onMutate: async ({ taskUuid, to }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<TaskRead[]>(key);
      queryClient.setQueryData<TaskRead[]>(key, (tasks) =>
        tasks?.map((task) =>
          task.uuid === taskUuid
            ? {
                ...task,
                column: { uuid: to.uuid, name: to.name, is_done: to.is_done },
                status: to.is_done ? "done" : "open",
              }
            : task,
        ),
      );
      return { before };
    },
    onError: (error, _vars, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
      showApiErrorToast(error, "Could not move the task.");
    },
    onSettled: (_data, _error, { taskUuid }) => {
      void queryClient.invalidateQueries({ queryKey: taskBoardKeys.lists(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: taskBoardKeys.task(scopeKey, taskUuid) });
    },
  });
}
