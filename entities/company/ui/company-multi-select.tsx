"use client";

import { useMemo } from "react";

import { useMe } from "@/entities/user";
import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";

/** A company a row already names — keeps its chip labelled before `useMe().companies` resolves. */
export interface KnownCompany {
  uuid: string;
  name: string;
}

export interface CompanyMultiSelectProps {
  /** Selected company uuids. */
  value: string[];
  onChange: (uuids: string[]) => void;
  /**
   * Companies the row already has. Labels the chips before the auth-me cache
   * resolves; one outside the user's access stays as a non-removable chip, so a
   * save never looks like it drops a company the user cannot see (the backend
   * keeps it — the replace only touches companies the user can access).
   */
  knownCompanies?: KnownCompany[];
  disabled?: boolean;
  placeholder?: string;
  /** Frame classes for the trigger — a float-label form passes its field here. */
  className?: string;
  /** Drop the clear-all cross (chips keep their own) — a float-label form shows a chevron there. */
  hideClearAllButton?: boolean;
}

/**
 * Several companies for a payload field (`TeamCreate.company_uuids`, the member
 * access editor). Options are EVERY company the user can reach (`useMe().companies`),
 * not the current selection: access editing spans the user's whole organization,
 * and the backend refuses any uuid outside it (`403 'You do not have access to
 * company <uuid>'`). Not a scope picker — `?company=` is the CompanySelector's.
 * Built on the shared async `MultipleSelector`, like `DepartmentMultiSelector`.
 */
export function CompanyMultiSelect({
  value,
  onChange,
  knownCompanies = [],
  disabled,
  placeholder = "Select companies…",
  className,
  hideClearAllButton,
}: CompanyMultiSelectProps) {
  const { companies } = useMe();

  const options: Option[] = useMemo(
    () => companies.map((company) => ({ value: company.uuid, label: company.name })),
    [companies],
  );

  const labelByUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const company of knownCompanies) map.set(company.uuid, company.name);
    for (const option of options) map.set(option.value, option.label);
    return map;
  }, [knownCompanies, options]);

  const accessible = useMemo(() => new Set(options.map((option) => option.value)), [options]);

  const selected: Option[] = useMemo(
    () =>
      value.map((uuid) => ({
        value: uuid,
        label: labelByUuid.get(uuid) ?? uuid,
        // Outside the user's access (never while the list is still unknown): shown, not removable.
        fixed: options.length > 0 && !accessible.has(uuid),
      })),
    [value, labelByUuid, options.length, accessible],
  );

  return (
    <MultipleSelector
      value={selected}
      options={options}
      onChange={(next) => onChange(next.map((option) => option.value))}
      placeholder={placeholder}
      hideClearAllButton={hideClearAllButton}
      disabled={disabled}
      hidePlaceholderWhenSelected
      className={className}
      emptyIndicator={
        <p className="py-2 text-center text-sm text-muted-foreground">No companies found.</p>
      }
    />
  );
}
