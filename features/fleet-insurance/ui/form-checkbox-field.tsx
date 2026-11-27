"use client";

import type { Control, FieldPath, FieldValues } from "react-hook-form";

import { Checkbox } from "@/shared/ui/components/checkbox";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

/**
 * A ticked statement with an optional hint under it and its own error line —
 * the insurance forms' "The newly-acquired window matches the policy" and
 * "The VIN list is right". (`EditSwitchField` has no error line, and these
 * ticks can be required to save.)
 */
export function FormCheckboxField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  disabled,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-col gap-1">
          <label className="flex cursor-pointer items-start gap-2.5">
            <FormControl>
              <Checkbox
                checked={field.value === true}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                disabled={disabled}
                className="mt-0.5"
              />
            </FormControl>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm/5 font-semibold text-label">{label}</span>
              {hint ? (
                <span className="text-sm/5 font-medium text-label-tertiary">{hint}</span>
              ) : null}
            </span>
          </label>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
