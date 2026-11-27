"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringApplicationDiffApplicationVersions,
  hrHiringApplicationListApplicationVersions,
} from "@/shared/api/generated/hr-hiring-application/hr-hiring-application";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/*
 * Both keys sit under the tab's `hrCandidatesKeys.application(scopeKey, uuid)`
 * (`sub(…, "application", uuid, …)` extends that key), so whatever invalidates
 * the application — a staff edit, a new link — refreshes the history and its
 * diffs by prefix, with nothing to wire.
 */

/**
 * The version history (`GET …/application/versions` → `ApplicationVersionRead[]`,
 * newest first), fetched while the dialog is open.
 */
export function useCandidateApplicationVersionsQuery(candidateUuid: string, enabled: boolean) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_APPLICATION_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "application", candidateUuid, "versions"),
    queryFn: () => hrHiringApplicationListApplicationVersions(candidateUuid),
    enabled: enabled && Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
  });
}

/**
 * What a version changed (`GET …/application/diff?to_version=N`): without
 * `from_version` the server compares it with the version it was built from (a
 * staff edit's base), else the one before it. Fetched for an expanded row only.
 */
export function useCandidateApplicationDiffQuery(candidateUuid: string, toVersion: number | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_APPLICATION_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "application", candidateUuid, "diff", toVersion),
    queryFn: () =>
      hrHiringApplicationDiffApplicationVersions(candidateUuid, {
        to_version: toVersion as number,
      }),
    enabled: toVersion !== null && Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
  });
}
