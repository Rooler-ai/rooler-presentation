import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { generalIssuesGetCompanyGeneralIssue } from "@/shared/api/generated/general-issues/general-issues";

import { generalIssuesKeys } from "../api/query-keys";

/** Single issue (detail page) — `GET /api/v1/general-issues/{issue_uuid}`. */
export const useGeneralIssueDetailQuery = (uuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: generalIssuesKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => generalIssuesGetCompanyGeneralIssue(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
};
