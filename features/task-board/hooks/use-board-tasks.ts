"use client";

import { useCallback, useMemo, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { TaskRead } from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { COLUMN_PAGE_SIZE, uniqueTasks, type ColumnTasks } from "../model/column-tasks";
import { columnSort, scopeParams, type TaskBoardScope } from "../model/scope";
import { BOARD_STALE_MS } from "./use-task-board-query";

/* The column clause goes last: a card list is always one column's, whatever the
   panel's rules say. */
const columnFilters = (scope: TaskBoardScope, columnUuid: string) =>
  mergeFiltersJson(
    scope.filters ?? undefined,
    JSON.stringify({ "column.uuid": { $eq: columnUuid } }),
  );

const fetchColumnPage = (scope: TaskBoardScope, columnUuid: string, page: number) =>
  taskBoardApi.listTasks({
    ...scopeParams(scope),
    filters: columnFilters(scope, columnUuid),
    sort: columnSort(scope.order),
    page,
    limit: COLUMN_PAGE_SIZE,
  });

/** A column's first `pages` pages as one list — what a refetch reloads. */
async function fetchColumn(
  scope: TaskBoardScope,
  columnUuid: string,
  pages: number,
): Promise<ColumnTasks> {
  const loaded = await Promise.all(
    Array.from({ length: pages }, (_, index) => fetchColumnPage(scope, columnUuid, index + 1)),
  );
  return {
    items: uniqueTasks(loaded.flatMap((page) => page.items ?? [])),
    total: loaded[0]?.meta.total ?? 0,
    pages,
  };
}

/* Module-level and structurally shared by TanStack: `columns` keeps its
   identity until some column's cards really change, so the board is not
   reseeded (which would drop a drag in flight) by an unrelated render. */
const combineColumns = (results: UseQueryResult<ColumnTasks>[]) => ({
  columns: results.map((result) => result.data),
  isPending: results.some((result) => result.isPending),
  isError: results.some((result) => result.isError),
  isPlaceholder: results.some((result) => result.isPlaceholderData),
});

export interface BoardColumnState {
  /** Cards the column has under the board's scope. */
  total: number;
  loaded: number;
  hasMore: boolean;
  isLoadingMore: boolean;
}

/**
 * The cards of every column of the board, one query per column — a column is
 * paged on its own (`COLUMN_PAGE_SIZE` cards, then "Load more"), so a long Done
 * never slows the rest. `tasks` is them all in board order, for `KanbanView`.
 */
export function useBoardTasks(scope: TaskBoardScope, columnUuids: readonly string[]) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  const { columns, isPending, isError, isPlaceholder } = useQueries({
    queries: columnUuids.map((columnUuid) => {
      const queryKey = taskBoardKeys.columnTasks(scopeKey, scope, columnUuid);
      return {
        queryKey,
        // As many pages as are on screen now, so a refetch never shortens a column.
        queryFn: () =>
          fetchColumn(
            scope,
            columnUuid,
            queryClient.getQueryData<ColumnTasks>(queryKey)?.pages ?? 1,
          ),
        enabled: Boolean(scopeKey),
        placeholderData: keepPreviousData,
        staleTime: BOARD_STALE_MS,
        refetchOnWindowFocus: true,
      };
    }),
    combine: combineColumns,
  });

  const [loadingMore, setLoadingMore] = useState<ReadonlySet<string>>(() => new Set());
  const setLoading = (columnUuid: string, on: boolean) =>
    setLoadingMore((current) => {
      const next = new Set(current);
      if (on) next.add(columnUuid);
      else next.delete(columnUuid);
      return next;
    });

  const loadMoreMutation = useMutation({
    mutationKey: ["task-board", "column", "load-more"],
    mutationFn: async (columnUuid: string) => {
      const queryKey = taskBoardKeys.columnTasks(scopeKey, scope, columnUuid);
      const current = queryClient.getQueryData<ColumnTasks>(queryKey);
      if (!current) return;
      const page = await fetchColumnPage(scope, columnUuid, current.pages + 1);
      queryClient.setQueryData<ColumnTasks>(queryKey, (data) =>
        data
          ? {
              items: uniqueTasks([...data.items, ...(page.items ?? [])]),
              total: page.meta.total,
              pages: data.pages + 1,
            }
          : data,
      );
    },
    onMutate: (columnUuid) => setLoading(columnUuid, true),
    onError: (error) => showApiErrorToast(error, "Could not load more tasks."),
    onSettled: (_data, _error, columnUuid) => setLoading(columnUuid, false),
  });
  const { mutate: requestMore } = loadMoreMutation;
  const loadMore = useCallback((columnUuid: string) => requestMore(columnUuid), [requestMore]);

  const tasks = useMemo<TaskRead[]>(
    () => columns.flatMap((column) => column?.items ?? []),
    [columns],
  );

  const byColumn = useMemo(() => {
    const state = new Map<string, BoardColumnState>();
    columnUuids.forEach((columnUuid, index) => {
      const column = columns[index];
      const loaded = column?.items.length ?? 0;
      const total = column?.total ?? 0;
      state.set(columnUuid, {
        total,
        loaded,
        hasMore: loaded < total,
        isLoadingMore: loadingMore.has(columnUuid),
      });
    });
    return state;
  }, [columnUuids, columns, loadingMore]);

  return { tasks, byColumn, isPending, isError, isPlaceholder, loadMore };
}
