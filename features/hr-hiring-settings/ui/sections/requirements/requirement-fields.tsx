"use client";

import type { ReactNode } from "react";
import {
  useController,
  useFormContext,
  type FieldPath,
  type FieldPathByValue,
} from "react-hook-form";

import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { EditTextareaField } from "@/shared/ui";
import { Switch } from "@/shared/ui/components/switch";
import { IconLock01 } from "@/shared/ui/icons";

import type { AiNoteKey } from "../../../model/types";
import { useFieldWarning } from "../../page-context";
import { SettingRow, SettingsNumberInput } from "@/shared/ui/settings-page";

type Values = HiringPipelineSettingsFormValues;
export type NumberPath = FieldPathByValue<Values, number>;

/** The grey "Federal rule" chip beside a locked rule's label (Figma 5772:94809). */
export const FederalRuleChip = () => (
  <span className="inline-flex h-6 items-center gap-1 rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-tertiary">
    <IconLock01 className="size-3" aria-hidden />
    Federal rule
  </span>
);

/** A `SettingsNumberInput` bound to one number field of the page form (red border on an error). */
export const RuleNumberInput = ({
  name,
  prefix,
  suffix,
  decimal,
  ariaLabel,
}: {
  name: NumberPath;
  prefix?: ReactNode;
  suffix?: ReactNode;
  decimal?: boolean;
  ariaLabel: string;
}) => {
  const { control } = useFormContext<Values>();
  const { field, fieldState } = useController({ control, name });
  return (
    <SettingsNumberInput
      ref={field.ref}
      name={field.name}
      value={field.value}
      onChange={field.onChange}
      onBlur={field.onBlur}
      prefix={prefix}
      suffix={suffix}
      decimal={decimal}
      invalid={Boolean(fieldState.error)}
      aria-label={ariaLabel}
    />
  );
};

/** The error message of one form field (server 422 paths land here too). */
export const useFieldError = (name: FieldPath<Values>) => {
  const { getFieldState, formState } = useFormContext<Values>();
  return getFieldState(name, formState).error?.message;
};

/** A row whose only control is one number box — "years: | 2", "crashes: | 1". */
export const NumberRuleRow = ({
  name,
  label,
  description,
  prefix,
  suffix,
  decimal,
  children,
}: {
  name: NumberPath;
  label: string;
  description?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  decimal?: boolean;
  children?: ReactNode;
}) => {
  const error = useFieldError(name);
  const warning = useFieldWarning(name);
  return (
    <SettingRow
      label={label}
      description={description}
      error={error}
      warning={warning}
      control={
        <RuleNumberInput
          name={name}
          prefix={prefix}
          suffix={suffix}
          decimal={decimal}
          ariaLabel={label}
        />
      }
    >
      {children}
    </SettingRow>
  );
};

/**
 * A rule that federal law keeps on (`disq_locked`, `ch_block_locked`): a switch
 * that stays on and can't be changed, with the "Federal rule" chip.
 */
export const FederalLockedRow = ({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children?: ReactNode;
}) => (
  <SettingRow
    label={label}
    description={description}
    badge={<FederalRuleChip />}
    control={<Switch size="lg" checked disabled aria-label={`${label} (always on)`} />}
  >
    {children}
  </SettingRow>
);

/** "Notes for the AI (optional)" — `rules.ai_notes.<key>`, half the card wide as drawn. */
export const AiNotesField = ({
  noteKey,
  placeholder,
}: {
  noteKey: AiNoteKey;
  placeholder: string;
}) => {
  const { control } = useFormContext<Values>();
  return (
    <div className="w-full max-w-[682px]">
      <EditTextareaField
        control={control}
        name={`rules.ai_notes.${noteKey}`}
        label="Notes for the AI (optional)"
        placeholder={placeholder}
        className="h-[100px]"
      />
    </div>
  );
};

/** A row that holds only the notes box (PSP, Clearinghouse, Background). */
export const AiNotesRow = (props: { noteKey: AiNoteKey; placeholder: string }) => (
  <div className="px-3 py-2.5">
    <AiNotesField {...props} />
  </div>
);
