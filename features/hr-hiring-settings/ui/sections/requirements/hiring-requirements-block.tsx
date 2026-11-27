"use client";

import { Controller, useFormContext } from "react-hook-form";

import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { SegmentedControl, type SegmentedControlOption } from "@/shared/ui";
import { IconLock01 } from "@/shared/ui/icons";

import type { CdlClass } from "../../../model/types";
import { SettingRow, SettingsSection, SettingsSectionNotice } from "@/shared/ui/settings-page";
import { AiNotesField, NumberRuleRow } from "./requirement-fields";

/** `null` (no class requirement) rides the segmented control as "any". */
type ClassChoice = CdlClass | "any";

const CLASS_OPTIONS: readonly SegmentedControlOption<ClassChoice>[] = [
  { value: "A", label: "A" },
  { value: "B", label: "B" },
  { value: "C", label: "C" },
  { value: "any", label: "Any" },
];

/** Hiring requirements (Figma 5764:93038): license class, CDL years, CDL review notes. */
export const HiringRequirementsBlock = () => {
  const { control } = useFormContext<HiringPipelineSettingsFormValues>();
  return (
    <SettingsSection
      id="hiring-requirements"
      title="Hiring requirements"
      description="Rules each check uses on top of federal requirements. A broken rule blocks the check and names the rule, so every decision can be explained."
      notice={
        <SettingsSectionNotice icon={<IconLock01 aria-hidden />}>
          Always checked on every report: it belongs to this driver (name, date of birth and license
          number match), and dates are counted from today.
        </SettingsSectionNotice>
      }
    >
      <Controller
        control={control}
        name="rules.required_cdl_class"
        render={({ field, fieldState }) => (
          <SettingRow
            label="Required license class"
            description="A candidate with a different class is blocked. Any = no class requirement."
            error={fieldState.error?.message}
            control={
              <SegmentedControl<ClassChoice>
                ariaLabel="Required license class"
                value={field.value ?? "any"}
                onValueChange={(next) => field.onChange(next === "any" ? null : next)}
                options={CLASS_OPTIONS}
                className="[&_button]:min-w-12"
              />
            }
          />
        )}
      />
      <NumberRuleRow
        name="rules.cdl_min_years"
        label="Minimum time holding a CDL"
        description="Counted from the CDL issue date."
        prefix="years:"
      >
        <AiNotesField
          noteKey="cdl_review"
          placeholder="For example: we accept out-of-state CDLs if the driver is moving to Texas within 30 days."
        />
      </NumberRuleRow>
    </SettingsSection>
  );
};
