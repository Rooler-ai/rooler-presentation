import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { generalIssuesListGeneralIssueTasks } from "@/shared/api/generated/general-issues/general-issues";

import { generalIssuesKeys } from "../api/query-keys";

/** Tasks of an issue — `GET /api/v1/general-issues/{issue_uuid}/tasks`. */
export const useGeneralIssueTasksQuery = (uuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: generalIssuesKeys.tasks(scopeKey, uuid ?? ""),
    queryFn: () => generalIssuesListGeneralIssueTasks(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
};
