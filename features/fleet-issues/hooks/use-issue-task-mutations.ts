"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetIssuesApi } from "../api/requests";
import { fleetIssuesKeys } from "../api/query-keys";
import type { IssueTaskCreate, IssueTaskUpdate } from "../model/types";

function useInvalidateIssue(issueUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => {
    queryClient.invalidateQueries({ queryKey: fleetIssuesKeys.detail(scopeKey, issueUuid) });
    // Task totals show on the list rows too.
    queryClient.invalidateQueries({ queryKey: fleetIssuesKeys.all(scopeKey) });
  };
}

export function useCreateIssueTaskMutation(issueUuid: string) {
  const invalidate = useInvalidateIssue(issueUuid);
  return useMutation({
    mutationFn: (data: IssueTaskCreate) => fleetIssuesApi.createTask(issueUuid, data),
    onSuccess: invalidate,
  });
}

export function useUpdateIssueTaskMutation(issueUuid: string) {
  const invalidate = useInvalidateIssue(issueUuid);
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: IssueTaskUpdate }) =>
      fleetIssuesApi.updateTask(issueUuid, taskUuid, data),
    onSuccess: invalidate,
  });
}

export function useDeleteIssueTaskMutation(issueUuid: string) {
  const invalidate = useInvalidateIssue(issueUuid);
  return useMutation({
    mutationFn: (taskUuid: string) => fleetIssuesApi.removeTask(issueUuid, taskUuid),
    onSuccess: invalidate,
  });
}
