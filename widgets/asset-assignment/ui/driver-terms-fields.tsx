"use client";

import type { Control, FieldPath, FieldValues } from "react-hook-form";

import { EditSwitchField, EditTextField } from "@/shared/ui";

import { DRIVER_TERM_SWITCHES, type DriverTermsValues } from "../model/assignment-forms";

/** Digits and one decimal point — the payment split is a percent. */
const sanitizePercent = (raw: string) => raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

/**
 * The six per-stint terms of a driver's employment (Assign, Transfer). Only
 * fields the user changes are sent — the form's dirty state decides, so the
 * untouched ones keep the backend's defaults / the current stint's terms.
 */
export function DriverTermsFields<T extends FieldValues & DriverTermsValues>({
  control,
  disabled,
}: {
  control: Control<T>;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="pt-2 text-sm font-medium text-label-secondary">Employment terms</p>
      <EditTextField
        control={control}
        name={"payment_allocation" as FieldPath<T>}
        label="Team pay split, %"
        inputMode="decimal"
        sanitize={sanitizePercent}
        disabled={disabled}
      />
      {DRIVER_TERM_SWITCHES.map(({ name, label }) => (
        <EditSwitchField
          key={name}
          control={control}
          name={name as FieldPath<T>}
          label={label}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
