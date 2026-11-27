"use client";

import { SettingsSection } from "@/shared/ui/settings-page";
import { AiNotesRow, FederalLockedRow, NumberRuleRow } from "./requirement-fields";

/** PSP report (Figma 5772:94198): crashes in 5 years, driver out-of-service rate, notes. */
export const PspBlock = () => (
  <SettingsSection id="hiring-requirements-psp" title="PSP report">
    <NumberRuleRow
      name="rules.psp_max_crashes_5y"
      label="Maximum crashes in 5 years"
      description="Counts every reported crash, since PSP does not show fault."
      prefix="crashes:"
    />
    {/* The design labels this row "Suspensions or revocations" (copied from the MVR card);
        the field is the driver out-of-service rate. */}
    <NumberRuleRow
      name="rules.psp_max_driver_oos_pct"
      label="Driver out-of-service rate"
      description="Out-of-service inspections ÷ all inspections in the last 3 years. Blocked above this."
      prefix="%:"
      decimal
    />
    <AiNotesRow
      noteKey="psp"
      placeholder="For example: ignore out-of-service orders that were later overturned."
    />
  </SettingsSection>
);

/** Clearinghouse query (Figma 5772:94507): the federal block (always on) and notes. */
export const ClearinghouseBlock = () => (
  <SettingsSection id="hiring-requirements-clearinghouse" title="Clearinghouse query">
    <FederalLockedRow
      label="Block disqualifying offenses"
      description="The driver can’t drive until the return-to-duty process is complete. Always on."
    />
    <AiNotesRow noteKey="clearinghouse" placeholder="Optional context for the AI." />
  </SettingsSection>
);
