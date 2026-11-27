"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useInfiniteMembersQuery } from "@/entities/member";
import { useScopeKey } from "@/shared/tenancy";
import type { Option } from "@/shared/ui/components/multiselect";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";

/**
 * Which side of the role filter to fetch:
 * - `include` → members WITHOUT the selected roles (`$nin`), addable directly.
 * - `exclude` → members WITH the selected roles (`$in`), removable from the set.
 */
export type MemberCandidateMode = "include" | "exclude";

const OPERATOR: Record<MemberCandidateMode, "$in" | "$nin"> = {
  exclude: "$in",
  include: "$nin",
};

/** Roomy page so the role-scoped candidate set shows without paging. */
const CANDIDATE_LIMIT = 100;

const labelFor = (fullName: string | null | undefined, uuid: string) =>
  fullName?.trim() ? fullName.trim() : uuid;

/**
 * Candidate options for the department Include/Exclude pickers.
 *
 * - With roles selected: sourced from `GET /core/departments/members` filtered by
 *   the roles' uuids (`$in`/`$nin` per `mode`).
 * - With no roles selected: falls back to the organization's member list
 *   (`GET /core/users`, org-wide — the selection does not narrow it), infinite-
 *   scrolled — the same list for both Include and Exclude.
 *
 * Returns normalized `{ value: uuid, label: full_name }` options plus the
 * infinite-scroll handles (`fetchNextPage` etc.) for the member fallback.
 */
export function useDepartmentMemberCandidatesQuery(mode: MemberCandidateMode, roleUuids: string[]) {
  const scopeKey = useScopeKey();
  const companyReady = Boolean(scopeKey);
  const hasRoles = roleUuids.length > 0;

  // Role-scoped member candidates (only when at least one role is selected).
  const membersQuery = useQuery({
    queryKey: departmentKeys.memberCandidates(scopeKey, mode, roleUuids),
    queryFn: () =>
      departmentsApi.memberDirectory({
        filters: JSON.stringify({ "role_obj.uuid": { [OPERATOR[mode]]: roleUuids } }),
        limit: CANDIDATE_LIMIT,
      }),
    enabled: companyReady && hasRoles,
    staleTime: 60 * 1000,
  });

  // Fallback member list when no role is selected, paged for infinite scroll.
  // The entity query has no `mode` in its key, so both pickers share one
  // cached request and the same list.
  const usersQuery = useInfiniteMembersQuery({ enabled: !hasRoles });

  const options: Option[] = useMemo(() => {
    if (hasRoles) {
      return (membersQuery.data?.items ?? []).map((r) => ({
        value: r.uuid,
        label: labelFor(r.full_name, r.uuid),
      }));
    }
    return usersQuery.rows.map((u) => ({ value: u.uuid, label: labelFor(u.full_name, u.uuid) }));
  }, [hasRoles, membersQuery.data, usersQuery.rows]);

  return {
    options,
    isLoading: hasRoles ? membersQuery.isLoading : usersQuery.isLoading,
    // Infinite scroll applies to the member fallback only.
    fetchNextPage: hasRoles ? undefined : () => void usersQuery.fetchNextPage(),
    hasNextPage: hasRoles ? false : Boolean(usersQuery.hasNextPage),
    isFetchingNextPage: hasRoles ? false : usersQuery.isFetchingNextPage,
  };
}
