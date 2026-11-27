"use client";

import { useFormContext } from "react-hook-form";

import { CompanyMultiSelect } from "@/entities/company";
import { useMe } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldMultiClassName,
} from "@/shared/ui";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import type { TeamCompanySummary, TeamFormValues } from "../model";

export interface TeamCompaniesFieldProps {
  /**
   * The team's covered companies as read (`TeamRead.companies`, accessible
   * ones only) — keeps a chip labelled before / without the auth-me rows.
   */
  knownCompanies?: readonly TeamCompanySummary[];
  disabled?: boolean;
}

/**
 * "Companies" of the team form — the shared `CompanyMultiSelect` (every
 * company the user can reach; the backend 403s one outside that) in the
 * dialog's float-label frame. Hidden in a one-company organization: the
 * dialog presets the only company, so the form looks as it did before
 * companies existed. The default under several follows the URL selection
 * (`defaultTeamCompanyUuids`), set by the dialog on open.
 */
export function TeamCompaniesField({ knownCompanies = [], disabled }: TeamCompaniesFieldProps) {
  const { control } = useFormContext<TeamFormValues>();
  const { companies } = useMe();

  // One company in the organization: nothing to choose — the value is preset.
  if (companies.length <= 1) return null;

  return (
    <FormField
      control={control}
      name="company_uuids"
      render={({ field }) => {
        const value = field.value ?? [];
        return (
          <FormItem className="group relative min-w-0 grid-cols-1">
            <FloatingLabel floated={value.length > 0}>Companies</FloatingLabel>
            <FormControl>
              <CompanyMultiSelect
                value={value}
                onChange={field.onChange}
                knownCompanies={[...knownCompanies]}
                disabled={disabled}
                placeholder=""
                hideClearAllButton
                className={cn(
                  floatingFieldMultiClassName,
                  value.length > 0
                    ? floatingFieldFloatedPadding
                    : "group-focus-within:pt-[22px] group-focus-within:pb-2",
                )}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
