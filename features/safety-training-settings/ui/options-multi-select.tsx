"use client";

import { useMemo } from "react";

import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";

export type MultiSelectChoice = { value: string; label: string; group?: string };

/**
 * A picker over a fixed list of options (BASICs, SMS groups, event types,
 * ladder behaviors) on the shared `MultipleSelector`; `group` on the options
 * groups the dropdown (SMS groups by BASIC).
 */
export function OptionsMultiSelect({
  options,
  value,
  onChange,
  placeholder,
  disabled,
  ariaLabel,
}: {
  options: readonly MultiSelectChoice[];
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const grouped = options.some((o) => o.group);
  const all: Option[] = useMemo(
    () =>
      options.map((o) => ({
        value: o.value,
        label: o.label,
        ...(o.group ? { group: o.group } : {}),
      })),
    [options],
  );
  const byValue = useMemo(() => new Map(all.map((o) => [o.value, o])), [all]);
  const selected: Option[] = useMemo(
    () => value.map((v) => byValue.get(v) ?? { value: v, label: v }),
    [value, byValue],
  );

  return (
    <MultipleSelector
      value={selected}
      options={all}
      groupBy={grouped ? "group" : undefined}
      onChange={(next) => onChange(next.map((o) => o.value))}
      placeholder={placeholder}
      hidePlaceholderWhenSelected
      disabled={disabled}
      inputProps={{ "aria-label": ariaLabel }}
      emptyIndicator={
        <p className="py-2 text-center text-sm text-label-secondary">Nothing matches.</p>
      }
    />
  );
}
