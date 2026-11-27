"use client";

import { Suspense } from "react";

import { MaintenanceBoard } from "@/features/fleet-maintenance";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";

function MaintenanceContent() {
  return <MaintenanceBoard />;
}

export default function MaintenancePage() {
  return (
    // Edge to edge: the tenant shell's padding is cancelled here and reapplied
    // around the board, as on every other section list.
    <SectionPage>
      <SectionPageHeader title="Maintenance" />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <Suspense fallback={<div>Loading…</div>}>
          <MaintenanceContent />
        </Suspense>
      </div>
    </SectionPage>
  );
}
