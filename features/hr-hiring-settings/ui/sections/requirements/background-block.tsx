"use client";

import { Controller, useFormContext } from "react-hook-form";

import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { Switch } from "@/shared/ui/components/switch";

import { SCREENING_AGENCY_SECTION_ID } from "../../../model/screening-agencies";
import { FormFieldset, SettingRow, SettingsSection } from "@/shared/ui/settings-page";
import { useScreeningAgencyControls } from "./screening-agency-controls";
import { AiNotesRow, NumberRuleRow } from "./requirement-fields";

/**
 * Background check (Figma 5772:94446): look-back, after-offer switch, agency, notes.
 * The agency (Add contact / Edit) saves on its own (`PUT …/screening-agencies`,
 * `hiring_settings:update` = `canEdit`), so it sits outside the `FormFieldset` and
 * isn't blocked by a page Save in flight.
 */
export const BackgroundBlock = () => {
  const { control } = useFormContext<HiringPipelineSettingsFormValues>();
  const agency = useScreeningAgencyControls("background");

  return (
    <>
      <SettingsSection
        id={SCREENING_AGENCY_SECTION_ID.background}
        title="Background check"
        action={agency.addAction}
      >
        {agency.row}
        <FormFieldset>
          <NumberRuleRow
            name="rules.bg_lookback_years"
            label="Look-back period"
            description="How far back criminal history is considered."
            prefix="years:"
          />
          <Controller
            control={control}
            name="rules.bg_after_offer"
            render={({ field, fieldState }) => (
              <SettingRow
                label="Run only after a conditional offer"
                description="Some states and cities don’t allow criminal history checks before an offer."
                error={fieldState.error?.message}
                htmlFor="hiring-settings-bg-after-offer"
                control={
                  <Switch
                    id="hiring-settings-bg-after-offer"
                    ref={field.ref}
                    size="lg"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                }
              />
            )}
          />
          <AiNotesRow
            noteKey="background"
            placeholder="For example: offenses older than 7 years don’t count unless they involve driving."
          />
        </FormFieldset>
      </SettingsSection>
      {agency.dialog}
    </>
  );
};
