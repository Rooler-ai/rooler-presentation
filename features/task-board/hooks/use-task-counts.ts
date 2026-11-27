"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { scopeParams, type TaskBoardScope } from "../model/scope";
import { BOARD_STALE_MS } from "./use-task-board-query";

/** What `GET /tasks/counts` can group by. */
export type TaskCountsGroupBy =
  "due_bucket" | "related_owner_type" | "state" | "state_category" | "type";

/**
 * Cards under `scope` counted per value of `groupBy` (`GET /tasks/counts`) —
 * the same rows the board's columns list. `counts[key]` is 0 for a value no
 * card has. Under `taskBoardKeys.lists`, so every card write refreshes it.
 */
export function useTaskCounts(scope: TaskBoardScope, groupBy: TaskCountsGroupBy) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: taskBoardKeys.counts(scopeKey, scope, groupBy),
    queryFn: () => taskBoardApi.counts({ ...scopeParams(scope), group_by: groupBy }),
    select: (data) => ({
      total: data.total,
      counts: Object.fromEntries(
        data.buckets.map((bucket) => [bucket.key, bucket.count]),
      ) as Partial<Record<string, number>>,
    }),
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
    staleTime: BOARD_STALE_MS,
    refetchOnWindowFocus: true,
  });
}
