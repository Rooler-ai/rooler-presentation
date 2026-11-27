"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";

import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { SegmentedControl, type SegmentedControlOption } from "@/shared/ui";
import { Switch } from "@/shared/ui/components/switch";

import type { InsuranceCompleteWhen, InsuranceLevel, InsuranceTrigger } from "../../../model/types";
import { SettingRow } from "@/shared/ui/settings-page";

type Values = HiringPipelineSettingsFormValues;

/** The pipeline step that `insurance.level` mirrors (guide 11 "Sync rule"). */
const INSURANCE_STEP_KEY = "insurance_notice";

const LEVEL_OPTIONS: readonly SegmentedControlOption<InsuranceLevel>[] = [
  { value: "required", label: "Required" },
  { value: "optional", label: "Optional" },
  { value: "off", label: "Off" },
];

const COMPLETE_WHEN_OPTIONS: readonly SegmentedControlOption<InsuranceCompleteWhen>[] = [
  { value: "sent", label: "The notice is sent" },
  { value: "approved", label: "The insurer approves the driver" },
];

const TRIGGER_OPTIONS: readonly SegmentedControlOption<InsuranceTrigger>[] = [
  { value: "cdl_review", label: "CDL review is done" },
  { value: "mvr_received", label: "MVR result is in" },
  { value: "screening_passed", label: "Screening passed" },
];

const LEVEL_DESCRIPTION: Record<InsuranceLevel, string> = {
  required: "Hiring is blocked until this step is complete.",
  optional: "The step shows on each case, but hiring can go on without it.",
  off: "No notice goes to your insurer and the step is hidden.",
};

const COMPLETE_WHEN_DESCRIPTION: Record<InsuranceCompleteWhen, string> = {
  sent: "The step is done as soon as the notice goes out.",
  approved:
    "The notice includes a link your agent uses to approve or decline the driver. Use this if drivers must be added to your policy before they drive.",
};

/**
 * Sets `insurance.level` and keeps the `insurance_notice` step's switch in step
 * when the level goes to or from Off (the steps section handles the reverse).
 */
export const useSetInsuranceLevel = () => {
  const { getValues, setValue } = useFormContext<Values>();
  return (next: InsuranceLevel) => {
    const previous = getValues("insurance.level");
    setValue("insurance.level", next, { shouldDirty: true, shouldValidate: true });
    if ((previous === "off") === (next === "off")) return;
    const index = getValues("steps").findIndex((step) => step.key === INSURANCE_STEP_KEY);
    if (index >= 0) setValue(`steps.${index}.on`, next !== "off", { shouldDirty: true });
  };
};

/** Requirement, complete-when, send-when, auto-send and attach-MVR (Figma 5764:93494–93564). */
export function InsuranceSettingsRows() {
  const { control, setValue } = useFormContext<Values>();
  const setLevel = useSetInsuranceLevel();
  const [level, completeWhen, trigger] = useWatch({
    control,
    name: ["insurance.level", "insurance.complete_when", "insurance.trigger"],
  });
  const attachBlocked = trigger === "cdl_review";

  return (
    <>
      <Controller
        control={control}
        name="insurance.level"
        render={({ field, fieldState }) => (
          <SettingRow
            label="Requirement"
            description={LEVEL_DESCRIPTION[field.value]}
            error={fieldState.error?.message}
            control={
              <SegmentedControl
                ariaLabel="Requirement"
                value={field.value}
                onValueChange={setLevel}
                options={LEVEL_OPTIONS}
              />
            }
          />
        )}
      />
      {level === "off" ? null : (
        <>
          <Controller
            control={control}
            name="insurance.complete_when"
            render={({ field, fieldState }) => (
              <SettingRow
                label="The step is complete when"
                description={COMPLETE_WHEN_DESCRIPTION[completeWhen]}
                error={fieldState.error?.message}
                control={
                  <SegmentedControl
                    ariaLabel="The step is complete when"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={COMPLETE_WHEN_OPTIONS}
                  />
                }
              />
            )}
          />
          <Controller
            control={control}
            name="insurance.trigger"
            render={({ field, fieldState }) => (
              <SettingRow
                label="Send when"
                description="Your insurer can see the driving record before approving the driver."
                error={fieldState.error?.message}
                control={
                  <SegmentedControl
                    ariaLabel="Send when"
                    value={field.value}
                    onValueChange={(next) => {
                      field.onChange(next);
                      // The backend forces attach_mvr off at CDL review — no MVR yet.
                      if (next === "cdl_review") {
                        setValue("insurance.attach_mvr", false, { shouldDirty: true });
                      }
                    }}
                    options={TRIGGER_OPTIONS}
                  />
                }
              />
            )}
          />
          <Controller
            control={control}
            name="insurance.auto_send"
            render={({ field, fieldState }) => (
              <SettingRow
                label="Send automatically"
                htmlFor="hiring-insurance-auto-send"
                description={
                  field.value
                    ? "Sent as soon as the candidate reaches that point."
                    : "A draft waits for someone on your team to review and send it."
                }
                error={fieldState.error?.message}
                control={
                  <Switch
                    id="hiring-insurance-auto-send"
                    size="lg"
                    ref={field.ref}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                }
              />
            )}
          />
          <Controller
            control={control}
            name="insurance.attach_mvr"
            render={({ field, fieldState }) => (
              <SettingRow
                label="Attach the MVR"
                htmlFor="hiring-insurance-attach-mvr"
                description={
                  attachBlocked
                    ? "Not available when the notice goes out at CDL review — the MVR isn’t in yet."
                    : "Only attached when the driver agreed in the consent forms to share it with your insurer."
                }
                error={fieldState.error?.message}
                control={
                  <Switch
                    id="hiring-insurance-attach-mvr"
                    size="lg"
                    ref={field.ref}
                    checked={attachBlocked ? false : field.value}
                    disabled={attachBlocked}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                }
              />
            )}
          />
        </>
      )}
    </>
  );
}
