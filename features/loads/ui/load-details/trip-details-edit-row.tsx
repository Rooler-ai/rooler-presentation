"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditTripFormValues } from "@/shared/schemas";
import { EntitySelect } from "@/shared/ui";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { EditSelectShell, EditTextField, editSelectClassName } from "./edit-field-shell";

function ResourceField({
  form,
  name,
  label,
  entityType,
  disabled,
  requireActiveContract,
}: {
  form: UseFormReturn<EditTripFormValues>;
  name: "driver_uuid" | "secondary_driver_uuid" | "truck_uuid" | "trailer_uuid";
  label: string;
  entityType: "driver" | "truck" | "trailer";
  disabled?: boolean;
  /** Driver fields only: no-contract drivers listed but not selectable. */
  requireActiveContract?: boolean;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="min-w-0 flex-1 space-y-0">
          <EditSelectShell label={label}>
            <FormControl>
              <EntitySelect
                entityType={entityType}
                params={
                  entityType === "driver"
                    ? requireActiveContract
                      ? { requireActiveContract: true }
                      : undefined
                    : // A truck/trailer already crewed to a driver is the normal
                      // thing to dispatch — never lock it out of trip pickers.
                      { allowUnavailable: true }
                }
                value={field.value}
                onChange={field.onChange}
                allowNone
                disabled={disabled}
                className={editSelectClassName}
              />
            </FormControl>
          </EditSelectShell>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export interface TripDetailsEditRowProps {
  form: UseFormReturn<EditTripFormValues>;
  disabled?: boolean;
}

/** Edit-mode Trip Details row (Figma 501:20385, merged strip 986:53544):
 * only what is actually editable — crew, resources and miles. Derived values
 * (Trip ID / Total miles / Driver gross) stay in the read-mode strip. */
export function TripDetailsEditRow({ form, disabled }: TripDetailsEditRowProps) {
  return (
    // Auto-fit grid: each field keeps ≥120px and wraps to the next line
    // instead of squeezing when the screen gets narrow.
    <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">
      <ResourceField
        form={form}
        name="driver_uuid"
        label="Primary driver"
        entityType="driver"
        disabled={disabled}
        requireActiveContract
      />
      <ResourceField
        form={form}
        name="secondary_driver_uuid"
        label="Secondary driver"
        entityType="driver"
        disabled={disabled}
        requireActiveContract
      />
      <ResourceField
        form={form}
        name="truck_uuid"
        label="Truck"
        entityType="truck"
        disabled={disabled}
      />
      <ResourceField
        form={form}
        name="trailer_uuid"
        label="Trailer"
        entityType="trailer"
        disabled={disabled}
      />
      <EditTextField
        form={form}
        name="loaded_miles"
        label="Loaded miles"
        inputMode="decimal"
        disabled={disabled}
      />
      <EditTextField
        form={form}
        name="deadhead_miles"
        label="Empty miles"
        inputMode="decimal"
        disabled={disabled}
      />
      <EditTextField
        form={form}
        name="gross_amount"
        label="Trip gross"
        inputMode="decimal"
        disabled={disabled}
      />
    </div>
  );
}
