"use client";

import { useFieldArray, useWatch, type Control, type FieldValues } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import {
  EditDateField,
  EditPhoneField,
  EditSelectField,
  EditTextareaField,
  EditTextField,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";

import {
  emptyEntry,
  entryScope,
  isShownIn,
  maskedHint,
  type ApplicationEditGroup,
  type ApplicationFormField,
} from "../../../../lib/application-edit";

/** The edit form's values: the section's answers under `values`, the audit reason beside them. */
export interface ApplicationEditFormValues {
  values: Record<string, unknown>;
  reason: string;
}

type EditControl = Control<ApplicationEditFormValues>;
/** Answer paths are built at runtime (`values.employers.0.empName`). */
type AnswerPath = `values.${string}`;

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const digitsAndDot = (raw: string) => raw.replace(/[^\d.]/g, "");

/** Fields that take the whole row of the two-column grid: long labels, free text, chips. */
export const isWideField = (field: ApplicationFormField): boolean =>
  ["textarea", "chips", "yesno"].includes(field.type) || field.label.length > 32;

/**
 * One answer of the definition as its float-label edit field, by `type`. Every
 * value is a string here (`"yes"` / `"no"` for a yes/no, `string[]` for chips);
 * `lib/application-edit.ts` turns them back into answers. A masked number (SSN,
 * license number) is a blank box with "Leave blank to keep ••1234".
 */
export function ApplicationEditField({
  control,
  field,
  name,
  last4,
}: {
  control: EditControl;
  field: ApplicationFormField;
  name: AnswerPath;
  last4?: string | null;
}) {
  const common = { control, name, label: field.label, required: field.required };

  switch (field.type) {
    case "yesno":
      return <EditSelectField {...common} options={YES_NO} />;
    case "choice":
      return <EditSelectField {...common} options={field.options ?? []} />;
    case "date":
      return <EditDateField {...common} min="1930-01-01" max="2100-12-31" />;
    case "tel":
      return <EditPhoneField {...common} />;
    case "textarea":
      return (
        <EditTextareaField
          control={control}
          name={name}
          label={field.label}
          placeholder={field.placeholder ?? field.hint ?? "Type here"}
        />
      );
    case "chips":
      return <ChipsField control={control} name={name} field={field} />;
    case "ssn":
    case "license_number":
      return <EditTextField {...common} placeholder={maskedHint(last4)} />;
    case "number":
      return <EditTextField {...common} inputMode="decimal" sanitize={digitsAndDot} />;
    case "month":
      return (
        <EditTextField
          {...common}
          placeholder="YYYY-MM"
          sanitize={(raw) => raw.replace(/[^\d-]/g, "").slice(0, 7)}
        />
      );
    case "zip":
      return (
        <EditTextField
          {...common}
          inputMode="numeric"
          sanitize={(raw) => raw.replace(/[^\d-]/g, "").slice(0, 10)}
        />
      );
    case "state":
      return (
        <EditTextField
          {...common}
          placeholder={field.placeholder ?? "TX"}
          sanitize={(raw) => raw.toUpperCase()}
        />
      );
    case "list":
      return <EditTextField {...common} placeholder="Separate with commas, like L, Z" />;
    default:
      return <EditTextField {...common} placeholder={field.placeholder ?? undefined} />;
  }
}

/** A multi-pick answer (endorsements, trailer types) as toggle pills. */
function ChipsField({
  control,
  name,
  field,
}: {
  control: EditControl;
  name: AnswerPath;
  field: ApplicationFormField;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field: controller }) => {
        const picked = Array.isArray(controller.value) ? (controller.value as string[]) : [];
        return (
          <FormItem className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
            <span className="text-sm font-medium text-label-secondary">{field.label}</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={field.label}>
              {(field.options ?? []).map((option) => {
                const on = picked.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      controller.onChange(
                        on
                          ? picked.filter((value) => value !== option.value)
                          : [...picked, option.value],
                      )
                    }
                    className={cn(
                      "h-8 rounded-full border px-3 text-sm/5 font-medium transition-colors",
                      on
                        ? "border-primary text-primary"
                        : "border-line text-label-secondary hover:bg-surface-secondary",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

/**
 * A repeat group (previous addresses, employers, accident and violation rows):
 * each entry a bordered box with its fields — a member's `show_if` read inside
 * its entry (an employer's fields vs a gap's explanation) — a remove button, and
 * "Add …" under the list.
 */
export function ApplicationEditGroupField({
  control,
  group,
}: {
  control: EditControl;
  group: ApplicationEditGroup;
}) {
  const name: AnswerPath = `values.${group.repeat}`;
  const { fields, append, remove } = useFieldArray({
    control: control as unknown as Control<FieldValues>,
    name,
  });
  const entries = useWatch({ control, name }) as Record<string, unknown>[] | undefined;
  const noun = group.label.toLowerCase();

  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      {fields.map((item, index) => {
        const scope = entryScope(group.members, entries?.[index] ?? {});
        return (
          <div
            key={item.id}
            className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm/5 font-semibold text-label">
                {group.label} {index + 1}
              </span>
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={`Remove ${noun} ${index + 1}`}
                className="flex rounded-sm text-accent-red outline-none focus-visible:ring-2 focus-visible:ring-primary [&_svg]:size-5"
              >
                <IconTrash01 aria-hidden />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {group.members
                .filter((member) => isShownIn(member, scope))
                .map((member) => (
                  <div key={member.key} className={cn(isWideField(member) && "sm:col-span-2")}>
                    <ApplicationEditField
                      control={control}
                      field={member}
                      name={`${name}.${index}.${member.key}`}
                    />
                  </div>
                ))}
            </div>
          </div>
        );
      })}
      {fields.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-secondary">None listed.</p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() => append(emptyEntry(group.members))}
      >
        <IconPlus aria-hidden className="size-5" />
        Add {noun}
      </Button>
    </div>
  );
}
