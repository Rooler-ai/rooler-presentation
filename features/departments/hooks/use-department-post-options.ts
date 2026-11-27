"use client";

import { useMemo } from "react";

import type { DepartmentMemberRef } from "../model/types";
import { useDepartmentMemberCandidatesQuery } from "./use-department-member-candidates-query";

/** Under a person the department does not hold yet — the save adds them. */
export const NOT_YET_MEMBER_HINT = "Will be added to the department";

export interface DepartmentPostOption {
  value: string;
  label: string;
  hint?: string;
}

export interface DepartmentPostOptionsInput {
  /** The form's selected roles. */
  roleUuids: string[];
  includeUuids: string[];
  excludeUuids: string[];
  /**
   * People already named on the department (its manager, delegate, included
   * members) — keeps a selected value labelled when it is not on a loaded page.
   */
  knownPeople: readonly (DepartmentMemberRef | null | undefined)[];
}

/**
 * Options for the Manager / Delegate pickers of the department form, from the
 * same candidate sets as the Include / Exclude pickers
 * (`useDepartmentMemberCandidatesQuery`, shared cache):
 *
 * - members under the form first — holders of the selected roles (the
 *   `exclude` side) and the included people, minus the excluded;
 * - then everyone else who could be one (the `include` side — the holders of
 *   no selected role, or the organization's members when no role is selected),
 *   hinted "Will be added to the department".
 *
 * `roleHolderUuids` is the holders set the submit needs to decide who must go
 * into `include_user_uuids` (`withPostsAsMembers`); empty with no role selected
 * — the `exclude` side then falls back to every member, which are NOT holders.
 */
export function useDepartmentPostOptions({
  roleUuids,
  includeUuids,
  excludeUuids,
  knownPeople,
}: DepartmentPostOptionsInput) {
  const hasRoles = roleUuids.length > 0;
  const holders = useDepartmentMemberCandidatesQuery("exclude", roleUuids);
  const others = useDepartmentMemberCandidatesQuery("include", roleUuids);

  const roleHolderUuids = useMemo(
    () => new Set(hasRoles ? holders.options.map((option) => option.value) : []),
    [hasRoles, holders.options],
  );

  const options: DepartmentPostOption[] = useMemo(() => {
    const labelByUuid = new Map<string, string>();
    for (const person of knownPeople) {
      if (person?.full_name?.trim()) labelByUuid.set(person.uuid, person.full_name.trim());
    }
    for (const option of [...holders.options, ...others.options]) {
      labelByUuid.set(option.value, option.label);
    }
    const label = (uuid: string) => labelByUuid.get(uuid) ?? uuid;

    const excluded = new Set(excludeUuids);
    const seen = new Set<string>();
    const result: DepartmentPostOption[] = [];
    const push = (uuid: string, isMember: boolean) => {
      if (seen.has(uuid)) return;
      seen.add(uuid);
      result.push({
        value: uuid,
        label: label(uuid),
        ...(isMember ? {} : { hint: NOT_YET_MEMBER_HINT }),
      });
    };

    for (const uuid of roleHolderUuids) if (!excluded.has(uuid)) push(uuid, true);
    for (const uuid of includeUuids) if (!excluded.has(uuid)) push(uuid, true);
    for (const option of others.options) push(option.value, false);
    for (const uuid of excludeUuids) push(uuid, false);
    // The saved posts, wherever they stand now.
    for (const person of knownPeople) {
      if (person) push(person.uuid, false);
    }
    return result;
  }, [knownPeople, holders.options, others.options, roleHolderUuids, includeUuids, excludeUuids]);

  return {
    options,
    roleHolderUuids,
    isLoading: holders.isLoading || others.isLoading,
    fetchNextPage: others.fetchNextPage,
    hasNextPage: others.hasNextPage,
    isFetchingNextPage: others.isFetchingNextPage,
  };
}
