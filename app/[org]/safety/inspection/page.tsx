"use client";

import { useSearchParams } from "next/navigation";

import {
  INSPECTIONS_TAB_PARAM,
  InspectionsAttentionPanel,
  InspectionsBoardTable,
  InspectionsHeaderActions,
  InspectionsOverview,
  useInspectionsBoardTabs,
} from "@/features/inspection";
import { ReportingBoundary } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { useTabbedTableTabs } from "@/widgets/section-table-command-bar";

/**
 * Safety › Inspections (Figma 6481:122558) — the Fleet shell: a 54px title
 * header ("New inspection"), then one white block with the five summary cards
 * and the `?tab=` strip under them — "Needs attention" (the open cards, with
 * search and kind chips; "Needs a person" is its `driver_unknown` chip since
 * BAC-508; the default while it holds any) and "Inspections" (the table, with
 * its own CSV) — and the tab's panels 4px apart on the secondary background.
 * The sidebar carries the navigation between Safety sections.
 */
export default function InspectionPage() {
  const searchParams = useSearchParams();
  const { tabs, activeTab } = useInspectionsBoardTabs(searchParams.get(INSPECTIONS_TAB_PARAM));
  const { tabItems, activeHref } = useTabbedTableTabs({
    param: INSPECTIONS_TAB_PARAM,
    tabs,
    activeTab: activeTab ?? "attention",
  });

  return (
    <SectionPage>
      <SectionPageHeader title="Inspections" actions={<InspectionsHeaderActions />} />

      {/* 4px of the secondary background under the header's rule (the page
          header standard), then the cards and the tab strip in one white
          block — the strip's own rule is the block's bottom edge — then the
          tab's panels. */}
      <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1">
        <div className="flex shrink-0 flex-col gap-2 bg-surface px-3 pt-3">
          <InspectionsOverview />
          <SectionRouteTabs
            aria-label="Inspections views"
            variant="underline"
            tabs={tabItems}
            activeHref={activeTab ? activeHref : ""}
          />
        </div>
        {activeTab === null ? (
          <Skeleton className="m-3 h-[240px] rounded-xl" aria-hidden />
        ) : (
          <ReportingBoundary key={activeTab} name={`safety-inspections-${activeTab}`}>
            {activeTab === "attention" ? (
              <InspectionsAttentionPanel />
            ) : (
              /* The table panel: the toolbar's own 12px row inset is its top padding. */
              <div className="flex min-h-0 flex-1 flex-col bg-surface px-3 pb-3">
                <InspectionsBoardTable />
              </div>
            )}
          </ReportingBoundary>
        )}
      </div>
    </SectionPage>
  );
}
