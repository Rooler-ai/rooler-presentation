"use client";

import { useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  useFormContext,
  useWatch,
  type FieldPath,
  type FieldValues,
  type UseFormSetError,
} from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import { getCompanyChoiceRequired } from "@/shared/lib/errors";
import { getInitials } from "@/shared/lib/format";
import {
  companyChoiceRows,
  resolveTargetCompanyUuid,
  TARGET_COMPANY_PARAM,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useSingleCompanyId,
  type CompanyChoiceRow,
  type TargetCompanyInput,
} from "@/shared/tenancy";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconBuilding07 } from "@/shared/ui/icons";

import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "./floating-label-field";

/** Default field name — what the backend's create schemas call it. */
export const COMPANY_FIELD_NAME = "company_uuid";

/** Radix refuses `value=""` on an item, so "no company" is its own sentinel inside the select. */
const NONE_VALUE = "__none__";

/** 20px company mark: the logo, else initials — the picker's language in a form row. */
export const CompanyAvatar = ({
  company,
  className,
}: {
  company: CompanyChoiceRow;
  className?: string;
}) => (
  <Avatar className={cn("size-5 rounded-md border border-line", className)}>
    {company.logo_url ? (
      <AvatarImage src={company.logo_url} alt="" className="object-cover" />
    ) : null}
    <AvatarFallback className="rounded-md bg-surface-secondary text-[9px] font-semibold text-label-secondary">
      {getInitials(company.name?.trim() || company.uuid)}
    </AvatarFallback>
  </Avatar>
);

export interface CompanyFieldProps {
  /** The form value holding the uuid (`""` = none). Default `company_uuid`. */
  name?: string;
  /** Default "Company"; the asset wizards say "Assign to company". */
  label?: string;
  description?: string;
  placeholder?: string;
  /**
   * Render nothing — the value preset to the one company — while
   * `useSingleCompanyId()` resolves (one selected company, or a one-company
   * org). Default on: a create form under `?company=<one>` looks unchanged.
   */
  hideWhenSingle?: boolean;
  /**
   * Visible mode only: preset the one selected company when the URL carries no
   * `?target_company=` hint. Default on (a unit created under one company
   * belongs to it); off where `""` is a real owner and the natural default —
   * a telephony line "Owned by" the Organization.
   */
  presetSingle?: boolean;
  /** Offer an explicit "no company" row writing `""` (a pool asset under 'All'). */
  allowNone?: boolean;
  noneLabel?: string;
  /** `stacked` = label above (dialogs); `floating` = the 50px float-label canon of the create forms. */
  variant?: "stacked" | "floating";
  disabled?: boolean;
  className?: string;
}

/**
 * The company a create form writes to, as an RHF field over the companies of
 * the CURRENT selection (rows from the auth-me cache — the same list
 * `useSingleCompanyId()` resolves from). Hidden with the value preset while
 * one company is resolved; otherwise it is the form's first field, preset to
 * the `?target_company=` hint when the URL carries one. Needs `<Form {...form}>`
 * (a `FormProvider`) above it and a string default (`company_uuid: ""`) in
 * `defaultValues`; validate with `companyUuidSchema(required)`; on submit pass
 * the value through `withCompanyUuid` / `companyUuidParams`.
 */
/**
 * What a visible `CompanyField` presets an empty value to: the
 * `?target_company=` hint, else — unless `presetSingle` is off — the one
 * selected company; `null` leaves the field empty. Pure core of the preset.
 */
export const companyFieldPreset = ({
  presetSingle,
  singleCompanyId,
  ...input
}: TargetCompanyInput & { presetSingle: boolean }): string | null =>
  resolveTargetCompanyUuid({ ...input, singleCompanyId: presetSingle ? singleCompanyId : null });

export function CompanyField({
  name = COMPANY_FIELD_NAME,
  label = "Company",
  description,
  placeholder = "Choose a company",
  hideWhenSingle = true,
  presetSingle = true,
  allowNone = false,
  noneLabel = "Unassigned",
  variant = "stacked",
  disabled,
  className,
}: CompanyFieldProps) {
  const { control, setValue } = useFormContext();
  const watched: unknown = useWatch({ control, name });
  const value = typeof watched === "string" ? watched : "";

  const single = useSingleCompanyId();
  const selection = useCompanySelection();
  // `MeCompany` rows — typed as chooser rows so the name and logo render.
  const accessible: readonly CompanyChoiceRow[] | undefined = useKnownAccessibleCompanies();
  const targetParam = useSearchParams().get(TARGET_COMPANY_PARAM);
  const target = companyFieldPreset({
    picked: value || null,
    targetParam,
    selection,
    accessible,
    singleCompanyId: single,
    presetSingle,
  });

  const hidden = hideWhenSingle && single !== null;
  const rows = useMemo(
    () => (hidden ? [] : companyChoiceRows(selection, accessible ?? [])),
    [hidden, selection, accessible],
  );

  // Hidden: the value follows the one company — also when the header picker
  // narrows the selection while the form is open. Not dirty: nothing the
  // user did.
  useEffect(() => {
    if (hidden && single && value.toLowerCase() !== single) {
      setValue(name, single, { shouldDirty: false });
    }
  }, [hidden, single, value, name, setValue]);

  // Visible: preset the `?target_company=` hint once, on the first render that
  // can judge it — a user who clears the field afterwards (allowNone) must not
  // see it come back. Under `all` the hint validates only against the
  // accessible companies, so until they are known (`undefined`) the hint is
  // still `null` and consuming the one shot here would drop it for good.
  const presetDone = useRef(false);
  useEffect(() => {
    if (hidden || presetDone.current || accessible === undefined) return;
    presetDone.current = true;
    if (!value && target) setValue(name, target, { shouldDirty: false });
  }, [hidden, accessible, value, target, name, setValue]);

  // Nothing to offer yet (the auth-me cache is empty): render nothing rather
  // than an empty select for a frame.
  if (hidden || accessible === undefined) return null;

  const floating = variant === "floating";

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const selectValue = field.value === "" && allowNone ? NONE_VALUE : (field.value as string);
        return (
          <FormItem className={cn(floating && "group relative", className)}>
            {floating ? (
              <FloatingLabel floated={Boolean(selectValue)} floatOnFocus={false} trailingIcon>
                {label}
              </FloatingLabel>
            ) : (
              <FormLabel>{label}</FormLabel>
            )}
            <Select
              value={selectValue || undefined}
              onValueChange={(next) => field.onChange(next === NONE_VALUE ? "" : next)}
              disabled={disabled}
            >
              <FormControl>
                <SelectTrigger
                  className={cn(
                    floating && floatingFieldSelectClassName,
                    floating && selectValue && floatingFieldFloatedPadding,
                    !floating && "w-full",
                  )}
                  onBlur={field.onBlur}
                >
                  <SelectValue placeholder={floating ? "" : placeholder} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {allowNone ? (
                  <SelectItem value={NONE_VALUE}>
                    <span className="flex items-center gap-2">
                      <IconBuilding07 className="size-5 text-label-tertiary" aria-hidden />
                      <span className="truncate text-label-secondary">{noneLabel}</span>
                    </span>
                  </SelectItem>
                ) : null}
                {rows.map((company) => (
                  <SelectItem key={company.uuid} value={company.uuid}>
                    <span className="flex min-w-0 items-center gap-2">
                      <CompanyAvatar company={company} />
                      <span className="truncate">{company.name?.trim() || company.uuid}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {description ? <FormDescription>{description}</FormDescription> : null}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

/**
 * Lands the backend's "needs exactly one company" 422 on the company field
 * (`form.setError`) instead of a toast — the form is where the user fixes it.
 * `false` when the error is something else, so the caller falls through to
 * `showApiErrorToast`. Use in a create mutation's `onError`.
 */
export const setCompanyChoiceError = <T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  name: FieldPath<T> = COMPANY_FIELD_NAME as FieldPath<T>,
): boolean => {
  const choice = getCompanyChoiceRequired(error);
  if (!choice) return false;
  setError(name, { type: "server", message: choice.detail });
  return true;
};
