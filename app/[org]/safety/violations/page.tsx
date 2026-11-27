"use client";

import { ViolationsBoard } from "@/features/safety-violations";
import { SectionPage } from "@/shared/ui/section-page";

/**
 * Safety › Violations — the Fleet shell (Trucks / Insurance): edge to edge,
 * the tenant shell's padding cancelled here and reapplied around the content.
 * The board draws the 55px "Violations" title header (Download CSV on the
 * right) and the content under it.
 */
export default function SafetyViolationsPage() {
  return (
    <SectionPage>
      <ViolationsBoard />
    </SectionPage>
  );
}
