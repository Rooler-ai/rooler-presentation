import type { QueryClient } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";

import { loadsKeys } from "./query-keys";

/**
 * Refetch every list a task change shows up in: the load's own board (its
 * totals and an open task dialog sit under it) and the caller's "My tasks"
 * tab with its counts (`myTasks` is their common prefix). A create, edit,
 * delete, reminder or attachment from either place must refresh both — the
 * same task is a card on each.
 */
export const invalidateLoadTaskLists = (
  queryClient: QueryClient,
  scopeKey: QueryScope,
  loadUuid: string,
): Promise<void> =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: loadsKeys.tasks(scopeKey, loadUuid) }),
    queryClient.invalidateQueries({ queryKey: loadsKeys.myTasks(scopeKey) }),
  ]).then(() => undefined);
