"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { SubtaskRead } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { BOARD_STALE_MS } from "./use-task-board-query";

/** A card's checklist (`GET /tasks/{uuid}/subtasks`), in order. Off while `enabled` is false. */
export function useTaskSubtasksQuery(
  taskUuid: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: taskBoardKeys.subtasks(scopeKey, taskUuid),
    queryFn: () => taskBoardApi.listSubtasks(taskUuid),
    enabled: enabled && Boolean(scopeKey),
    staleTime: BOARD_STALE_MS,
    refetchOnWindowFocus: true,
  });
}

export interface ToggleSubtaskVariables {
  subtaskUuid: string;
  done: boolean;
}

/**
 * Tick or un-tick a checklist item (`PATCH …/subtasks/{uuid}` `{done}`). The
 * tick shows at once and goes back if the PATCH fails. The backend does not
 * complete the card when the last item is ticked. Afterwards the lists are
 * refreshed — a card's "2/5" (`subtasks`) changed.
 */
export function useToggleSubtaskMutation(taskUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const key = taskBoardKeys.subtasks(scopeKey, taskUuid);

  return useMutation({
    mutationKey: ["task-board", "subtask", "toggle"],
    mutationFn: ({ subtaskUuid, done }: ToggleSubtaskVariables) =>
      taskBoardApi.updateSubtask(taskUuid, subtaskUuid, { done }),
    onMutate: async ({ subtaskUuid, done }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<SubtaskRead[]>(key);
      queryClient.setQueryData<SubtaskRead[]>(key, (items) =>
        items?.map((item) => (item.uuid === subtaskUuid ? { ...item, done } : item)),
      );
      return { before };
    },
    onError: (error, _variables, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
      showApiErrorToast(error, "Could not update the subtask.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: taskBoardKeys.lists(scopeKey) });
    },
  });
}
