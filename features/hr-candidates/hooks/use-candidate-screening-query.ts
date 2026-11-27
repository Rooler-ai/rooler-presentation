"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrHiringScreeningGetScreening } from "@/shared/api/generated/hr-hiring-screening/hr-hiring-screening";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/** The Screening board's cache key — the commands in `use-candidate-screening-mutations` refetch it. */
export const candidateScreeningKey = (scopeKey: QueryScope, uuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "screening", uuid);

/**
 * The Screening step's board (`GET /hr/hiring-cases/{uuid}/screening` →
 * `ScreeningBoardRead`): one card per check the pipeline requires, "N of M
 * done", the hiring score (also the header pill's, before hire). Off without
 * `screening_check:read`, or when `enabled` is false.
 */
export function useCandidateScreeningQuery(uuid: string, options?: { enabled?: boolean }) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SCREENING_CHECK_READ);

  return useQuery({
    queryKey: candidateScreeningKey(scopeKey, uuid),
    queryFn: () => hrHiringScreeningGetScreening(uuid),
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead && (options?.enabled ?? true),
  });
}
