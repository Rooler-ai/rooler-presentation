"use client";

import { useFieldArray, useWatch, type Control } from "react-hook-form";

import { MVR_CONVICTIONS_MAX, type MvrEntryFormValues } from "@/shared/schemas";
import { EditDateField, EditSelectField, EditSwitchField, EditTextField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { emptyMvrConvictionRow } from "../model/mvr-entry";

const LICENSE_ACTION_OPTIONS = [
  { value: "unknown", label: "Not shown on the MVR" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, 3);

/**
 * The repeatable conviction list of the MVR form (`MvrConviction` per row):
 * violation and conviction dates, state, ticket number, the violation as the
 * MVR writes it, mph over, in a CMV, and whether it led to a license action.
 * The list may stay empty — an MVR sent only to release holds. A row "Read
 * the MVR" added without a readable violation date says so until it's entered
 * (the date is required on save).
 */
export function MvrConvictionRows({
  control,
  disabled,
}: {
  control: Control<MvrEntryFormValues>;
  disabled?: boolean;
}) {
  const rows = useFieldArray({ control, name: "convictions" });
  const values = useWatch({ control, name: "convictions" });
  const full = rows.fields.length >= MVR_CONVICTIONS_MAX;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-label">Convictions</p>
        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-xl border-line px-3 shadow-none"
          disabled={disabled || full}
          onClick={() => rows.append(emptyMvrConvictionRow())}
        >
          <IconPlus className="mr-1 size-4" /> Add a conviction
        </Button>
      </div>
      {rows.fields.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-3 py-3 text-[13px]/5 text-label-secondary">
          No convictions on this MVR. Save it anyway to release holds with a clean MVR.
        </p>
      ) : null}
      {rows.fields.map((row, index) => (
        <fieldset
          key={row.id}
          className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-secondary p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <legend className="text-[13px]/5 font-semibold text-label">
              Conviction {index + 1}
            </legend>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-label-secondary"
              aria-label={`Remove conviction ${index + 1}`}
              disabled={disabled}
              onClick={() => rows.remove(index)}
            >
              <IconTrash01 className="size-4" />
            </Button>
          </div>
          {values?.[index]?.from_read && !values[index]?.offense_on ? (
            <p className="text-[13px]/5 text-accent-orange">
              The violation date wasn&apos;t readable on the MVR. Enter it, or remove the line.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <EditDateField
              control={control}
              name={`convictions.${index}.offense_on`}
              label="Violation date"
              required
              disabled={disabled}
            />
            <EditDateField
              control={control}
              name={`convictions.${index}.conviction_on`}
              label="Conviction date"
              disabled={disabled}
            />
          </div>
          <EditTextField
            control={control}
            name={`convictions.${index}.offense_text`}
            label="Violation"
            placeholder="As the MVR writes it, e.g. Speeding 81/65"
            required
            disabled={disabled}
          />
          <div className="grid grid-cols-[80px_1fr_110px] gap-2">
            <EditTextField
              control={control}
              name={`convictions.${index}.state`}
              label="State"
              sanitize={(raw) =>
                raw
                  .toUpperCase()
                  .replace(/[^A-Z]/g, "")
                  .slice(0, 2)
              }
              disabled={disabled}
            />
            <EditTextField
              control={control}
              name={`convictions.${index}.citation_number`}
              label="Ticket number"
              disabled={disabled}
            />
            <EditTextField
              control={control}
              name={`convictions.${index}.speed_over_mph`}
              label="Mph over"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={disabled}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-2">
              <EditSwitchField
                control={control}
                name={`convictions.${index}.in_cmv`}
                label="In a CMV"
                disabled={disabled}
              />
              <EditSwitchField
                control={control}
                name={`convictions.${index}.hazmat_placarded`}
                label="Placarded hazmat"
                disabled={disabled}
              />
            </div>
            <EditSelectField
              control={control}
              name={`convictions.${index}.led_to_license_action`}
              label="Led to a license action"
              options={LICENSE_ACTION_OPTIONS}
              disabled={disabled}
            />
          </div>
        </fieldset>
      ))}
    </div>
  );
}
