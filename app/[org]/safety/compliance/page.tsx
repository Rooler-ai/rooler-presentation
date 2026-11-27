import { Suspense } from "react";

import { LiabilityAlertBanner } from "@/features/fleet-insurance";
import { ComplianceBoard, ComplianceHeaderActions } from "@/features/safety-compliance";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";

/**
 * Safety › Compliance — the page header standard (docs/guides/detail-view-standard.md):
 * the 54px title header with its rule (the info button, "Run now" and
 * Settings on the right), 4px of the secondary background, then one white
 * panel with the liability notice and the five-column board, all edge to
 * edge. The board fills the rest of the viewport; its columns scroll on their
 * own. Suspense: the board reads the search
 * params (`?item=`, the links' `?from=`).
 */
export default function CompliancePage() {
  return (
    <SectionPage>
      <SectionPageHeader title="Compliance" actions={<ComplianceHeaderActions />} />

      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className="flex min-h-0 flex-1 flex-col gap-3 bg-surface p-3">
          {/* FMCSA liability watch: renders nothing without fleet_insurance:read
              or when all is well. */}
          <LiabilityAlertBanner />
          <Suspense fallback={null}>
            <ComplianceBoard />
          </Suspense>
        </div>
      </div>
    </SectionPage>
  );
}
