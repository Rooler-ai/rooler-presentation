"use client";

import { Suspense } from "react";

import {
  DOCUMENT_REQUESTS_TAB_PARAM,
  DocumentRequestsBoard,
  useDocumentRequestsTabs,
} from "@/features/hr-document-requests";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { useTabbedTableTabs } from "@/widgets/section-table-command-bar";

/**
 * HR › Document requests — a 55px title header over a full-width `?tab=` strip of
 * the request states (Waiting, the default, / Received / Cancelled / All, with
 * counts), then the board, edge to edge like every section list.
 */
function DocumentRequestsPageBody() {
  const { activeTab, tabs, tabFilter } = useDocumentRequestsTabs();
  const { tabItems, activeHref } = useTabbedTableTabs({
    param: DOCUMENT_REQUESTS_TAB_PARAM,
    tabs,
    activeTab,
  });

  return (
    <SectionPage>
      <SectionPageHeader
        title="Document requests"
        description="What the office asked candidates to send, across every hiring case"
        bordered={false}
      />
      <SectionRouteTabs
        aria-label="Request states"
        variant="underline"
        className="shrink-0 border-b border-line bg-surface px-4"
        tabs={tabItems}
        activeHref={activeHref}
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-2 pb-4">
        <DocumentRequestsBoard tabFilter={tabFilter} />
      </div>
    </SectionPage>
  );
}

export default function DocumentRequestsPage() {
  return (
    <Suspense fallback={null}>
      <DocumentRequestsPageBody />
    </Suspense>
  );
}
