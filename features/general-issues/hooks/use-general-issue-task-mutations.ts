import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  generalIssuesCreateGeneralIssueTask,
  generalIssuesDeleteGeneralIssueTask,
  generalIssuesUpdateGeneralIssueTask,
} from "@/shared/api/generated/general-issues/general-issues";
import type { GeneralIssueTaskCreate, GeneralIssueTaskUpdate } from "@/shared/api/generated/models";

import { generalIssuesKeys } from "../api/query-keys";

/**
 * Task CRUD mutations for a single issue. Each one invalidates ONLY the issue's
 * tasks query (`generalIssuesKeys.tasks`), so the embedded Tasks table refreshes
 * without reloading the rest of the Detail View.
 */
export const useCreateGeneralIssueTaskMutation = (issueUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (payload: GeneralIssueTaskCreate) =>
      generalIssuesCreateGeneralIssueTask(issueUuid, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: generalIssuesKeys.tasks(scopeKey, issueUuid),
      });
    },
  });
};

export const useUpdateGeneralIssueTaskMutation = (issueUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ taskUuid, payload }: { taskUuid: string; payload: GeneralIssueTaskUpdate }) =>
      generalIssuesUpdateGeneralIssueTask(issueUuid, taskUuid, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: generalIssuesKeys.tasks(scopeKey, issueUuid),
      });
    },
  });
};

export const useDeleteGeneralIssueTaskMutation = (issueUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (taskUuid: string) => generalIssuesDeleteGeneralIssueTask(issueUuid, taskUuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: generalIssuesKeys.tasks(scopeKey, issueUuid),
      });
    },
  });
};
