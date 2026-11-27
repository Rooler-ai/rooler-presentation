"use client";

import { useMemo } from "react";

import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";

import { useRolesQuery } from "../hooks/use-roles-query";
import type { RoleRef } from "../model/types";

export interface RolesMultiSelectorProps {
  /** Selected role uuids. */
  value: string[];
  onChange: (uuids: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  /**
   * Roles already assigned to the department. Keeps selected chips labelled
   * (and never silently dropped) before the `/core/roles` list resolves.
   */
  knownRoles?: RoleRef[];
  /** Frame classes for the trigger — the float-label form passes its 50px field here. */
  className?: string;
  /** Drop the clear-all cross (chips keep their own) — the float-label form shows a chevron there. */
  hideClearAllButton?: boolean;
}

/**
 * Multi-select roles picker, sourced from `/core/roles`. Reuses the shared async
 * `MultipleSelector` — same wiring as `DepartmentMultiSelector`.
 */
export function RolesMultiSelector({
  value,
  onChange,
  disabled,
  placeholder = "Select roles…",
  knownRoles = [],
  className,
  hideClearAllButton,
}: RolesMultiSelectorProps) {
  const { data, isLoading } = useRolesQuery();

  const allOptions: Option[] = useMemo(
    () => (data ?? []).map((r) => ({ value: r.uuid, label: r.name })),
    [data],
  );

  // Resolve a label for every selected uuid — prefer the loaded list, fall back
  // to the department's own roles, then to the raw uuid as a last resort.
  const labelByUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of knownRoles) map.set(r.uuid, r.name);
    for (const o of allOptions) map.set(o.value, o.label);
    return map;
  }, [knownRoles, allOptions]);

  const selected: Option[] = useMemo(
    () => value.map((uuid) => ({ value: uuid, label: labelByUuid.get(uuid) ?? uuid })),
    [value, labelByUuid],
  );

  return (
    <MultipleSelector
      value={selected}
      options={allOptions}
      onChange={(opts) => onChange(opts.map((o) => o.value))}
      // An empty placeholder means a float label owns the idle text — keep it clear.
      placeholder={isLoading && placeholder ? "Loading roles…" : placeholder}
      hideClearAllButton={hideClearAllButton}
      disabled={disabled}
      hidePlaceholderWhenSelected
      className={className}
      emptyIndicator={
        <p className="py-2 text-center text-sm text-muted-foreground">No roles found.</p>
      }
    />
  );
}
