"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrHiringPevGetPevTab } from "@/shared/api/generated/hr-hiring-pev/hr-hiring-pev";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * The candidate's previous employment verification — the PEV tab
 * (`GET /hr/hiring-cases/{uuid}/pev` → `PevTabRead`): the summary and deadline,
 * one request per previous employer (newest job first) and the driver's
 * rights. The candidate row is its hiring case, so its uuid is the case uuid.
 * Off without `hiring_case:read`; the 40.25 drug and alcohol answers come
 * back only with `drug_alcohol_result:read` (the backend strips them).
 */
export function useCandidatePevQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.pev(scopeKey, uuid ?? ""),
    queryFn: () => hrHiringPevGetPevTab(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
    // A release signed or an employer's online answer lands elsewhere; with no
    // hiring realtime yet, refetch when the recruiter comes back to the tab.
    refetchOnWindowFocus: true,
  });
}
