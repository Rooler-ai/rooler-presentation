"use client";

import { ReportingBoundary } from "@/shared/ui";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { CompanyHiringSettingsCard } from "../company-settings/company-hiring-settings-card";
import { ScreeningAgenciesCard } from "./screening-agencies-card";

/**
 * Administration › HR settings › Hiring rules: what every hiring case of the
 * company follows whatever the position type — auto-archive, how long checks
 * and the application count, Eligible again (`…/settings/company`) — and the
 * screening agencies. The agencies save from their dialog; the rules with the
 * page's Discard / Save band at the bottom. Not versioned.
 */
export function HiringRulesSettingsPage() {
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Hiring rules"
        description="Rules every hiring case follows, the same for every position type."
      />
      <ReportingBoundary name="hiring-rules-agencies" variant="compact">
        <ScreeningAgenciesCard />
      </ReportingBoundary>
      {/* Last: its sticky Discard / Save band closes the page. */}
      <ReportingBoundary name="hiring-rules-company" variant="compact">
        <CompanyHiringSettingsCard />
      </ReportingBoundary>
    </div>
  );
}
