"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  loadTasksAllLoadTaskTotals,
  loadTasksListAllLoadTasks,
} from "@/shared/api/generated/load-tasks/load-tasks";

import { loadsKeys } from "../api/query-keys";
import { MY_LOAD_TASKS_ASSIGNEE } from "../model/my-load-tasks";

const PAGE_LIMIT = 50;

/**
 * The caller's load tasks across every load of the selection
 * (`GET /load-tasks?assignee=me`), page by page for an infinite grid. Rows of
 * several companies mix under a multi-company selection — each carries its
 * `company`. `trip` is always null here (the API skips it on this list).
 */
export function useMyLoadTasksQuery() {
  const scopeKey = useScopeKey();

  return useInfiniteQuery({
    queryKey: loadsKeys.myTasks(scopeKey),
    queryFn: ({ pageParam }) =>
      loadTasksListAllLoadTasks({
        assignee: MY_LOAD_TASKS_ASSIGNEE,
        page: pageParam,
        limit: PAGE_LIMIT,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.has_next ? last.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey),
  });
}

/** The same set's counts per status (`GET /load-tasks/totals?assignee=me`). */
export function useMyLoadTaskTotalsQuery() {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.myTaskTotals(scopeKey),
    queryFn: () => loadTasksAllLoadTaskTotals({ assignee: MY_LOAD_TASKS_ASSIGNEE }),
    enabled: Boolean(scopeKey),
  });
}
