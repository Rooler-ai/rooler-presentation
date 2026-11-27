"use client";

import type { Control, FieldPath, FieldValues } from "react-hook-form";

import { AssigneeSelect } from "@/entities/member";
import { cn } from "@/shared/lib/cn";
import {
  DateField,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

/**
 * A floated field's 22px / 8px padding sits its trigger icon (chevron,
 * calendar) 7px under the field's middle; this lifts it back. Local to the
 * disputes forms: the shared float-label classes have the same offset.
 */
export const FLOATED_ICON = "[&>svg]:-translate-y-[7px]";

/**
 * The dispute's owner in the float-label canon: a staff member. `noneLabel`
 * names what "none" means — "You" in New dispute (the server makes the
 * opener the owner); without it there is no "none" to pick.
 */
export function DisputeOwnerField<T extends FieldValues>({
  control,
  name,
  disabled,
  noneLabel,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  disabled?: boolean;
  noneLabel?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 grid-cols-1">
          <FloatingLabel floated floatOnFocus={false} trailingIcon>
            Owner
          </FloatingLabel>
          <FormControl>
            <AssigneeSelect
              value={field.value}
              onChange={(uuid) => field.onChange(uuid)}
              allowNone={Boolean(noneLabel)}
              noneLabel={noneLabel}
              placeholder={noneLabel ?? "Pick the owner"}
              staffOnly
              disabled={disabled}
              className={cn(
                floatingFieldSelectClassName,
                floatingFieldFloatedPadding,
                FLOATED_ICON,
              )}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The dispute's target date in the float-label canon; `placeholder` names the server's default. */
export function DisputeTargetDateField<T extends FieldValues>({
  control,
  name,
  disabled,
  placeholder = "Pick a date",
}: {
  control: Control<T>;
  name: FieldPath<T>;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 grid-cols-1">
          <FloatingLabel floated floatOnFocus={false} trailingIcon>
            Target date
          </FloatingLabel>
          <FormControl>
            <DateField
              value={field.value}
              onChange={field.onChange}
              placeholder={placeholder}
              iconPosition="end"
              disabled={disabled}
              className={cn(
                floatingFieldSelectClassName,
                floatingFieldFloatedPadding,
                FLOATED_ICON,
                // The empty field's hint, as EditTextField's: quaternary, regular.
                !field.value && "font-normal text-label-quaternary",
              )}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
