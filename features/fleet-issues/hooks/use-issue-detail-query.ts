"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetIssuesApi } from "../api/requests";
import { fleetIssuesKeys } from "../api/query-keys";

export function useIssueDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetIssuesKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => fleetIssuesApi.get(uuid!),
    enabled: Boolean(scopeKey && uuid),
  });
}
