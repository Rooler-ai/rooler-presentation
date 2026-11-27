"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { useScopeKey } from "@/shared/tenancy";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { COLUMN_PAGE_SIZE } from "../model/column-tasks";
import { listSort } from "../model/list-view";
import { scopeParams, type TaskBoardScope } from "../model/scope";
import { BOARD_STALE_MS } from "./use-task-board-query";

/**
 * The List view's cards: `GET /tasks` under the board's scope (a status tab
 * already merged in — `listStatusScope`), every column at once, paged as the
 * table scrolls. Ordered by `listSort`. Under `taskBoardKeys.lists`, so every
 * write of the board refreshes it; it gets no optimistic patch of its own.
 */
export function useTaskList(scope: TaskBoardScope, { enabled = true }: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: taskBoardKeys.listRows(scopeKey, scope),
    queryFn: (page) =>
      taskBoardApi.listTasks({
        ...scopeParams(scope),
        sort: listSort(scope.order),
        page,
        limit: COLUMN_PAGE_SIZE,
      }),
    enabled: enabled && Boolean(scopeKey),
    placeholderData: keepPreviousData,
    staleTime: BOARD_STALE_MS,
    refetchOnWindowFocus: true,
  });
}
