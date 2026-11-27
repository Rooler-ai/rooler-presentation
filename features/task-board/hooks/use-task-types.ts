"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import type { TaskTypes } from "../model/task-types";

/** The registry changes with a backend release, not with anyone's work — read it rarely. */
const TASK_TYPES_STALE_MS = 60 * 60 * 1000;

/**
 * Every task type's states (label, category, colour), transitions and due-soon
 * window (`GET /tasks/types`) — what the card's state chip, the dialog's
 * transition buttons and the board's drag read. One read for every card.
 */
export function useTaskTypes() {
  const scopeKey = useScopeKey();

  return useQuery<TaskTypes>({
    queryKey: taskBoardKeys.types(scopeKey),
    queryFn: () => taskBoardApi.listTaskTypes(),
    enabled: Boolean(scopeKey),
    staleTime: TASK_TYPES_STALE_MS,
    gcTime: TASK_TYPES_STALE_MS,
  });
}
