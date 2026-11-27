"use client";

import { use } from "react";

import { OnboardingProcessDetail } from "@/features/hr-onboarding";

export default function OnboardingProcessDetailPage({
  params,
}: {
  params: Promise<{ processUuid: string }>;
}) {
  const { processUuid } = use(params);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* App-relative: the detail scopes its back navigation itself. */}
      <OnboardingProcessDetail processUuid={processUuid} basePath="/hr/boarding?tab=onboarding" />
    </div>
  );
}
