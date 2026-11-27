"use client";

import { Controller, type Control, type FieldErrors } from "react-hook-form";

import { DateField, EntitySelect } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { IconTrash01 } from "@/shared/ui/icons";

import type { ChargeBackItemsFormValues } from "../lib/charge-back-items-form.schema";
import { LeaseFileField } from "./lease-file-field";

export interface ChargeBackItemRowProps {
  driverUuid: string;
  control: Control<ChargeBackItemsFormValues>;
  errors: FieldErrors<ChargeBackItemsFormValues>;
  index: number;
  /** Locks the inputs (no permission, or a save in flight). */
  disabled: boolean;
  /** Shows the remove button (the viewer may edit the list); off while `disabled`. */
  canRemove: boolean;
  onRemove: () => void;
}

/**
 * One row of the lease's charge-back list (handoff safety 12 §8, Figma's
 * driver detail page): financial type, how the lease computes it (free text,
 * e.g. "$150 per severity point"), the lease clause's file, and when it takes
 * effect. `PUT` replaces the whole list, so a row never saves on its own.
 */
export function ChargeBackItemRow({
  driverUuid,
  control,
  errors,
  index,
  disabled,
  canRemove,
  onRemove,
}: ChargeBackItemRowProps) {
  const rowErrors = errors.items?.[index];

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-label-secondary">Financial type</label>
          <Controller
            control={control}
            name={`items.${index}.financial_type_uuid`}
            render={({ field }) => (
              <EntitySelect
                entityType="financial_type"
                value={field.value || null}
                onChange={(uuid) => field.onChange(uuid ?? "")}
                disabled={disabled}
                placeholder="Select a financial type"
              />
            )}
          />
          {rowErrors?.financial_type_uuid ? (
            <p className="text-xs font-medium text-accent-red">
              {rowErrors.financial_type_uuid.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-label-secondary">Effective from</label>
          <Controller
            control={control}
            name={`items.${index}.effective_from`}
            render={({ field }) => (
              <DateField value={field.value} onChange={field.onChange} disabled={disabled} />
            )}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-label-secondary">
          How the lease computes it
        </label>
        <Controller
          control={control}
          name={`items.${index}.computation_text`}
          render={({ field }) => (
            <Input
              {...field}
              placeholder="e.g. $150 per severity point"
              disabled={disabled}
              aria-invalid={Boolean(rowErrors?.computation_text) || undefined}
            />
          )}
        />
        {rowErrors?.computation_text ? (
          <p className="text-xs font-medium text-accent-red">
            {rowErrors.computation_text.message}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2">
        <Controller
          control={control}
          name={`items.${index}.lease_file_uuid`}
          render={({ field }) => (
            <LeaseFileField
              driverUuid={driverUuid}
              value={field.value}
              onChange={field.onChange}
              disabled={disabled}
            />
          )}
        />
        {canRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Remove this charge-back"
            disabled={disabled}
            onClick={onRemove}
          >
            <IconTrash01 className="size-4" aria-hidden />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
