"use client";

import { useMemo } from "react";

import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";

import { useUserOptionsQuery } from "../hooks/use-user-options-query";

export interface InterviewerSelectorProps {
  /** Selected user uuids. */
  value: string[];
  onChange: (uuids: string[]) => void;
  disabled?: boolean;
  /** Whether to load the user list (e.g. only while the dialog is open). */
  enabled?: boolean;
  /**
   * Interviewers already on the meeting — keeps their chips labelled (never
   * silently dropped) before the `/core/users` list resolves.
   */
  knownInterviewers?: { uuid: string; full_name: string }[];
  /** Overrides the built-in placeholder (float-label callers pass ""). */
  placeholder?: string;
  /** Styles the field frame (e.g. the dialogs' 50px float-label frame). */
  className?: string;
}

/**
 * Multi-select interviewer picker, sourced from `/api/v1/core/users`. Emits the
 * selected user uuids as a `string[]` for `interviewer_user_uuids`.
 */
export function InterviewerSelector({
  value,
  onChange,
  disabled,
  enabled = true,
  knownInterviewers = [],
  placeholder,
  className,
}: InterviewerSelectorProps) {
  const { options: allOptions, isLoading } = useUserOptionsQuery(enabled);

  // Resolve a label for every selected uuid — prefer the loaded list, fall back
  // to the meeting's own interviewers, then to the raw uuid as a last resort.
  const labelByUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const i of knownInterviewers) map.set(i.uuid, i.full_name);
    for (const o of allOptions) map.set(o.value, o.label);
    return map;
  }, [knownInterviewers, allOptions]);

  const selected: Option[] = useMemo(
    () => value.map((uuid) => ({ value: uuid, label: labelByUuid.get(uuid) ?? uuid })),
    [value, labelByUuid],
  );

  return (
    <MultipleSelector
      value={selected}
      options={allOptions}
      onChange={(opts) => onChange(opts.map((o) => o.value))}
      placeholder={placeholder ?? (isLoading ? "Loading users…" : "Select interviewers…")}
      disabled={disabled}
      className={className}
      hidePlaceholderWhenSelected
      // Portaled dropdown: never clipped by the dialog's scroll area and flips
      // open upward via collision detection when the field sits near the bottom.
      dropdownPortal
      emptyIndicator={
        <p className="py-2 text-center text-sm text-muted-foreground">No users found.</p>
      }
    />
  );
}
