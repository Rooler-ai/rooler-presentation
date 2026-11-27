"use client";

import type { ReactNode } from "react";

import { SearchField } from "@/shared/ui/search-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

/** The dropdown's "every status" value (a Radix item can't be empty). */
const ALL_STATUSES = "all";

export interface EsignStatusOption {
  value: string;
  label: string;
  /** Shown at the option's right edge in the open list, never in the closed trigger. */
  count?: number;
}

function OptionCount({ count }: { count: number | undefined }) {
  return count != null ? (
    <span className="ml-auto pl-3 text-label-secondary tabular-nums">{count}</span>
  ) : null;
}

/**
 * Submitted's status filter (Figma 6431:113586, "All Packages"): every
 * status or one, with an optional count per option.
 */
export function EsignStatusSelect({
  value,
  onChange,
  allLabel,
  allCount,
  options,
}: {
  value: string | null;
  onChange: (status: string | null) => void;
  allLabel: string;
  allCount?: number;
  options: readonly EsignStatusOption[];
}) {
  return (
    <Select
      value={value ?? ALL_STATUSES}
      onValueChange={(next) => onChange(next === ALL_STATUSES ? null : next)}
    >
      <SelectTrigger
        aria-label="Status"
        className="h-9 w-[180px] rounded-[10px] border-line text-sm shadow-none"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_STATUSES} trailing={<OptionCount count={allCount} />}>
          {allLabel}
        </SelectItem>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            trailing={<OptionCount count={option.count} />}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Submitted's toolbar row (Figma 6431:113583): the Packages | Documents
 * switch on the left, a 240px search and the status dropdown on the right —
 * its own row over the grid (no Table Settings), wrapping on a phone.
 */
export function EsignSubmittedToolbar({
  start,
  search,
  onSearchChange,
  searchLabel,
  status,
}: {
  start?: ReactNode;
  /** `undefined` hides the search (the list's query-config has no searchable field). */
  search?: string;
  onSearchChange: (search: string) => void;
  searchLabel: string;
  /** The status dropdown, when the list can filter by status. */
  status?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
      {start ?? <span />}
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        {search !== undefined ? (
          <SearchField
            value={search}
            onChange={onSearchChange}
            placeholder="Search drivers or documents"
            aria-label={searchLabel}
            className="min-w-0 flex-1 sm:w-[240px] sm:flex-none"
          />
        ) : null}
        {status}
      </div>
    </div>
  );
}

/** The list's querykit `filters` for one status (`undefined` = every status). */
export const esignStatusFilterJson = (status: string | null): string | undefined =>
  status ? JSON.stringify({ status: { $eq: status } }) : undefined;
