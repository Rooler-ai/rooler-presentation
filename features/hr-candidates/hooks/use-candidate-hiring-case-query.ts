"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrHiringCasesGetHiringCase } from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * The candidate's hiring case (`GET /hr/hiring-cases/{uuid}` → `CaseDetailRead`):
 * the Pipeline tab's steps and progress, "What we are waiting on" (`blockers`,
 * derived on the server) and "Duplicate Records Found" (`duplicates`).
 *
 * A hiring case is the candidate row itself (`HiringCase = Candidate` in the
 * backend), so the candidate's uuid is the case uuid. Off without
 * `hiring_case:read`, so a recruiter without it gets an empty pipeline rather
 * than a 403 toast.
 */
export function useCandidateHiringCaseQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.hiringCase(scopeKey, uuid ?? ""),
    queryFn: () => hrHiringCasesGetHiringCase(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
  });
}
