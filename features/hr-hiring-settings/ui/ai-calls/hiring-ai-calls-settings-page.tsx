"use client";

import { ReportingBoundary } from "@/shared/ui";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { AiCallSettingsCard } from "../company-settings/ai-call-settings-card";
import { AutomaticAiCallsCard } from "./automatic-ai-calls-card";

/**
 * Administration › HR settings › AI calls (FRONTEND-306): the automatic AI calls
 * switch and how calls go — tries, voicemail, what the answer changes, the
 * waiting items that start one. Company-wide (the same for every position
 * type). The switch saves at once; the rest with the page's Discard / Save band
 * at the bottom. Not versioned.
 */
export function HiringAiCallsSettingsPage() {
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="AI calls"
        description="Automated phone calls to drivers who agreed to calls, the same for every position type."
      />
      <ReportingBoundary name="hiring-ai-calls-switch" variant="compact">
        <AutomaticAiCallsCard />
      </ReportingBoundary>
      <ReportingBoundary name="hiring-ai-calls-settings" variant="compact">
        <AiCallSettingsCard />
      </ReportingBoundary>
    </div>
  );
}
