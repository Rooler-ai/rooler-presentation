"use client";

import { FactoringDefaultFactorCard } from "@features/factoring-company-factors";

import { ReportingBoundary } from "@/shared/ui";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { FactoringFactorsSettingsSlot } from "./factoring-settings-slots";

/**
 * Administration › Factoring (`/company-settings/factoring`, under
 * `RequireSingleCompany`): the selected company's default factor over the
 * organization's factors. A widget, not a feature page, because the factors
 * section needs the provider catalog of `@features/factoring-providers`.
 */
export const FactoringSettingsPage = () => (
  <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-3">
    <SettingsPageHeader
      title="Factoring"
      description="The factor new AR batches bill through, and the factoring companies you work with."
    />
    <ReportingBoundary name="factoring-settings-default-factor" variant="compact">
      <FactoringDefaultFactorCard />
    </ReportingBoundary>
    <ReportingBoundary name="factoring-settings-factors" variant="compact">
      <FactoringFactorsSettingsSlot />
    </ReportingBoundary>
  </div>
);
