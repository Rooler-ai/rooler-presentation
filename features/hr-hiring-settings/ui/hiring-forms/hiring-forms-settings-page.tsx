"use client";

import { ReportingBoundary } from "@/shared/ui";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { ApplicationFormSection } from "./application-form-section";
import { ConsentFormsSection } from "./consent-forms-section";
import { QuickApplyFormSection } from "./quick-apply-form-section";

/**
 * Administration › HR settings › Hiring forms: the consent documents candidates sign
 * (view, edit and publish a new version — guide 03), the Quick apply form (its own
 * Save) and a read-only preview of the application form (guide 04). All per company
 * (the route asks for one); each saves on its own, no page form.
 */
export function HiringFormsSettingsPage() {
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-20">
      <SettingsPageHeader
        title="Hiring forms"
        description="The consent forms, the Quick apply form and the application candidates fill in."
      />
      <ReportingBoundary name="hiring-forms-consents" variant="compact">
        <ConsentFormsSection />
      </ReportingBoundary>
      <ReportingBoundary name="hiring-forms-quick-apply" variant="compact">
        <QuickApplyFormSection />
      </ReportingBoundary>
      <ReportingBoundary name="hiring-forms-application" variant="compact">
        <ApplicationFormSection />
      </ReportingBoundary>
    </div>
  );
}
