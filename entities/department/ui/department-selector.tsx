"use client";

import { useMemo } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";

import { useDepartmentOptionsQuery } from "../hooks/use-department-options-query";

export interface DepartmentSelectorProps {
  /** Selected department uuid (or null/empty for none). */
  value: string | null | undefined;
  onChange: (uuid: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  /** Adds an "All departments" entry that maps to `null` (e.g. for filters). */
  includeAll?: boolean;
  triggerId?: string;
}

const ALL_VALUE = "__all__";

/**
 * Single-select department picker, sourced from `/core/departments`. Use for
 * assignment / user-filtering UIs. For multi-select use `DepartmentMultiSelector`.
 */
export function DepartmentSelector({
  value,
  onChange,
  disabled,
  placeholder = "Select department",
  className,
  includeAll = false,
  triggerId,
}: DepartmentSelectorProps) {
  const { options, isLoading } = useDepartmentOptionsQuery();

  return (
    <Select
      // Always controlled: Radix Select takes "" as "nothing selected" (shows the
      // placeholder), whereas `undefined` would flip the control to uncontrolled
      // until the first pick and React would warn on the switch.
      value={value || (includeAll ? ALL_VALUE : "")}
      onValueChange={(v) => onChange(v === ALL_VALUE ? null : v)}
      disabled={disabled || isLoading}
    >
      <SelectTrigger id={triggerId} className={className}>
        <SelectValue placeholder={isLoading ? "Loading…" : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {includeAll ? <SelectItem value={ALL_VALUE}>All departments</SelectItem> : null}
        {options.map((d) => (
          <SelectItem key={d.uuid} value={d.uuid}>
            {d.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export interface DepartmentMultiSelectorProps {
  /** Selected department uuids. */
  value: string[];
  onChange: (uuids: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}

/** Multi-select department picker (e.g. filtering users by several departments). */
export function DepartmentMultiSelector({
  value,
  onChange,
  disabled,
  placeholder = "Filter by department…",
}: DepartmentMultiSelectorProps) {
  const { options } = useDepartmentOptionsQuery();

  const allOptions: Option[] = useMemo(
    () => options.map((d) => ({ value: d.uuid, label: d.name })),
    [options],
  );

  const selected: Option[] = useMemo(
    () =>
      value
        .map((uuid) => allOptions.find((o) => o.value === uuid))
        .filter((o): o is Option => o !== undefined),
    [value, allOptions],
  );

  return (
    <MultipleSelector
      value={selected}
      defaultOptions={allOptions}
      onChange={(opts) => onChange(opts.map((o) => o.value))}
      placeholder={placeholder}
      disabled={disabled}
      hidePlaceholderWhenSelected
    />
  );
}
