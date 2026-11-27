"use client";

import React, { useMemo } from "react";

import { memberLabel, useInfiniteMembersQuery } from "@/entities/member";
import { cn } from "@/shared/lib/cn";
import { IconViewToggle, SearchField, toolbarDropdownTriggerClass } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconChevronDown, IconGrid01, IconTable } from "@/shared/ui/icons";

import { UNASSIGNED_RECRUITER, type CandidatesFiltersState } from "../hooks/use-candidates-filters";

/** Radix Select needs a non-empty value for the "All …" item. */
const ALL = "all";
const NOT_AVAILABLE = "Not available yet";

const VIEW_OPTIONS = [
  { value: "table", label: "Table view", icon: IconTable },
  { value: "kanban", label: "Kanban view", icon: IconGrid01 },
] as const;

/**
 * Table / Kanban switch (Figma 6949:112793). Memoized — `onChange` is a stable
 * callback and `isKanban` only flips on a click, so kanban drags don't
 * re-render it.
 */
export const CandidatesViewToggle = React.memo(function CandidatesViewToggle({
  isKanban,
  onChange,
}: {
  isKanban: boolean;
  onChange: (next: "table" | "kanban") => void;
}) {
  return (
    <IconViewToggle
      ariaLabel="Candidates view"
      value={isKanban ? "kanban" : "table"}
      onChange={onChange}
      options={VIEW_OPTIONS}
    />
  );
});

/**
 * The toolbar's right cluster: search, recruiter and source filters. Their
 * state lives in the URL (`useCandidatesFilters`); a dropdown whose field the
 * list's query-config does not accept is disabled instead of sending a filter
 * the backend would reject.
 */
export function CandidatesToolbarFilters({ filters }: { filters: CandidatesFiltersState }) {
  const {
    searchInput,
    setSearchInput,
    recruiter,
    setRecruiter,
    source,
    setSource,
    sourceOptions,
    canFilterRecruiter,
    canFilterUnassigned,
    canFilterSource,
  } = filters;

  // The org's members — the first page is enough for the dropdown.
  const members = useInfiniteMembersQuery({ enabled: canFilterRecruiter });
  const memberOptions = useMemo(
    () =>
      members.rows
        .map((member) => ({ value: member.uuid, label: memberLabel(member) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [members.rows],
  );
  const recruiterValue = recruiter ?? ALL;
  // A recruiter from a shared link who is past the first page still needs an
  // item, or the trigger would render empty.
  const recruiterMissing =
    recruiter !== null &&
    recruiter !== UNASSIGNED_RECRUITER &&
    !memberOptions.some((o) => o.value === recruiter);

  const sourceValue = source ?? ALL;
  const sourceSelected = sourceOptions.find((o) => o.uuids.includes(source ?? ""));

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
      <SearchField
        value={searchInput}
        onChange={setSearchInput}
        placeholder="Search..."
        aria-label="Search candidates"
        className="w-60"
      />

      <span title={canFilterRecruiter ? undefined : NOT_AVAILABLE}>
        <Select
          value={recruiterValue}
          onValueChange={(value) => setRecruiter(value === ALL ? null : value)}
          disabled={!canFilterRecruiter}
        >
          <SelectTrigger
            aria-label="Filter by recruiter"
            icon={IconChevronDown}
            className={cn(toolbarDropdownTriggerClass, "w-[180px]")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Recruiters</SelectItem>
            {canFilterUnassigned ? (
              <SelectItem value={UNASSIGNED_RECRUITER}>Unassigned</SelectItem>
            ) : null}
            {recruiterMissing ? (
              <SelectItem value={recruiter}>Selected recruiter</SelectItem>
            ) : null}
            {memberOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </span>

      <span title={canFilterSource ? undefined : NOT_AVAILABLE}>
        <Select
          value={sourceSelected ? sourceSelected.value : sourceValue}
          onValueChange={(value) => setSource(value === ALL ? null : value)}
          disabled={!canFilterSource}
        >
          <SelectTrigger
            aria-label="Filter by source"
            icon={IconChevronDown}
            className={cn(toolbarDropdownTriggerClass, "w-[180px]")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All sources</SelectItem>
            {source && !sourceSelected ? (
              <SelectItem value={source}>Selected source</SelectItem>
            ) : null}
            {sourceOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </span>
    </div>
  );
}
