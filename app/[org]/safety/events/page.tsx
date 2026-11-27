"use client";

import { Suspense } from "react";

import { SafetyEventsQueue } from "@/features/safety-events";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";

/**
 * Safety › Events — the page header standard (docs/guides/detail-view-standard.md):
 * the 54px title header with its rule, 4px of the secondary background, then
 * the queue in one white panel, all edge to edge. The sidebar carries the
 * Safety navigation, so the page has no section tabs.
 */
export default function SafetyEventsPage() {
  return (
    <SectionPage>
      <SectionPageHeader title="Events" />

      {/* The page header standard: 4px of the secondary background under the
          header's rule, then one white panel — the line of copy, then the grid
          (its toolbar's own 12px inset under the copy). */}
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className="flex min-h-0 flex-1 flex-col bg-surface px-3 pt-3 pb-3">
          {/* The queue keeps its filters in the URL (`useSearchParams`). */}
          <Suspense fallback={null}>
            <SafetyEventsQueue />
          </Suspense>
        </div>
      </div>
    </SectionPage>
  );
}
