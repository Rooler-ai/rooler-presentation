"use client";

import { useMemo } from "react";

import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";

import {
  useDepartmentMemberCandidatesQuery,
  type MemberCandidateMode,
} from "../hooks/use-department-member-candidates-query";
import type { DepartmentMemberRef } from "../model/types";

export interface MembersMultiSelectorProps {
  /** Which candidate set to fetch — see `MemberCandidateMode`. */
  mode: MemberCandidateMode;
  /** Selected roles whose holders scope the candidate list. */
  roleUuids: string[];
  /** Selected member uuids. */
  value: string[];
  onChange: (uuids: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  /**
   * Uuids chosen in the opposite field — hidden from this picker's options so a
   * user can't be in both Include and Exclude at once. Client-side only.
   */
  excludeUuids?: string[];
  /**
   * Already-selected members (from the edited department). Keeps selected chips
   * labelled — and never dropped — without an extra request to resolve names.
   */
  knownMembers?: DepartmentMemberRef[];
  /** Frame classes for the trigger — the float-label form passes its 50px field here. */
  className?: string;
  /** Drop the clear-all cross (chips keep their own) — the float-label form shows a chevron there. */
  hideClearAllButton?: boolean;
}

/**
 * Multi-select members picker for the department Include/Exclude fields. Sourced
 * from `/core/departments/members` filtered by the selected roles. Reuses the
 * shared async `MultipleSelector` — same wiring as `RolesMultiSelector`.
 */
export function MembersMultiSelector({
  mode,
  roleUuids,
  value,
  onChange,
  disabled,
  placeholder = "Select members…",
  knownMembers = [],
  excludeUuids = [],
  className,
  hideClearAllButton,
}: MembersMultiSelectorProps) {
  const {
    options: candidates,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useDepartmentMemberCandidatesQuery(mode, roleUuids);

  // Drop users already chosen in the opposite field so they can't be in both.
  const allOptions = useMemo(() => {
    if (excludeUuids.length === 0) return candidates;
    const excluded = new Set(excludeUuids);
    return candidates.filter((o) => !excluded.has(o.value));
  }, [candidates, excludeUuids]);

  // Resolve a label for every selected uuid — prefer the loaded candidate list,
  // fall back to the department's own members, then to the raw uuid.
  const labelByUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of knownMembers) if (m.full_name?.trim()) map.set(m.uuid, m.full_name.trim());
    for (const o of candidates) map.set(o.value, o.label);
    return map;
  }, [knownMembers, candidates]);

  const selected: Option[] = useMemo(
    () => value.map((uuid) => ({ value: uuid, label: labelByUuid.get(uuid) ?? uuid })),
    [value, labelByUuid],
  );

  return (
    <MultipleSelector
      value={selected}
      options={allOptions}
      onChange={(opts) => onChange(opts.map((o) => o.value))}
      disabled={disabled}
      // An empty placeholder means a float label owns the idle text — keep it clear.
      placeholder={isLoading && placeholder ? "Loading members…" : placeholder}
      hideClearAllButton={hideClearAllButton}
      hidePlaceholderWhenSelected
      className={className}
      onLoadMore={fetchNextPage}
      hasMore={hasNextPage}
      isLoadingMore={isFetchingNextPage}
      emptyIndicator={
        <p className="py-2 text-center text-sm text-muted-foreground">No members found.</p>
      }
    />
  );
}
