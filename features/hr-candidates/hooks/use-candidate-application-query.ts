"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrHiringApplicationGetApplication } from "@/shared/api/generated/hr-hiring-application/hr-hiring-application";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";
import { toCandidateApplicationView } from "../lib/application-downloads";

/**
 * The candidate's driver application (`GET /hr/hiring-cases/{uuid}/application`
 * → `ApplicationTabRead`): the latest signed version — or, before the driver
 * signs, the draft (`source: "draft"`) or nothing (`"empty"`). The Application
 * tab's cards and the Pipeline's application step both read it; the cache
 * holds the server's answer, the narrowed `CandidateApplication` is selected
 * from it — plus `downloads`, for the tab's toolbar (`CandidateApplicationView`).
 * Off without `hiring_application:read`.
 */
export function useCandidateApplicationQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_APPLICATION_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.application(scopeKey, uuid ?? ""),
    queryFn: () => hrHiringApplicationGetApplication(uuid as string),
    select: toCandidateApplicationView,
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
  });
}
