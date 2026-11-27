"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { taskBoardListTasks } from "@/shared/api/generated/task-board/task-board";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/** The API's page cap — one page is a case's whole task list. */
const CASE_TASKS_LIMIT = 100;

/**
 * The hiring case's tasks (`GET /tasks`, related owner = the case), newest
 * first — the Activity tab's task cards. Filtered on `related_owner_uuid`
 * alone: the case uuid is the candidate uuid, and older tasks name the owner
 * type `candidates` rather than `hiring_cases` (docs/guides/hr/10-tasks.md).
 * Off without `task:read`.
 */
export function useCandidateTasksQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.TASK_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "tasks", uuid ?? ""),
    queryFn: async () => {
      const page = await taskBoardListTasks({
        filters: JSON.stringify({ related_owner_uuid: { $eq: uuid } }),
        sort: "created_at:desc",
        limit: CASE_TASKS_LIMIT,
      });
      return page.items ?? [];
    },
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
  });
}
