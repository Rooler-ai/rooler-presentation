"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import {
  CANDIDATES_TAB_PARAM,
  CANDIDATES_TABS,
  CandidatesAddMenu,
  CandidatesBoard,
  isCandidatesTab,
} from "@/features/hr-candidates";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { useTabbedTableTabs } from "@/widgets/section-table-command-bar";

/**
 * HR › Candidates: the 55px header with the page's CTA, a `?tab=` strip —
 * All (the table / kanban, the default) and Archived — then the board.
 */
function CandidatesPageBody() {
  const raw = useSearchParams().get(CANDIDATES_TAB_PARAM);
  const activeTab = isCandidatesTab(raw) ? raw : "all";
  const { tabItems, activeHref } = useTabbedTableTabs({
    param: CANDIDATES_TAB_PARAM,
    tabs: CANDIDATES_TABS,
    activeTab,
  });

  return (
    // Edge to edge: the tenant shell's padding is cancelled here; the board
    // draws its own full-width KPI strip and the 12px-inset table section.
    <div className="relative -mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      {/* The 55px header every section list draws, with the page's CTA; the tab strip under it carries the rule. */}
      <header className="flex h-[55px] shrink-0 items-center justify-between gap-3 bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Candidates</h1>
        <CandidatesAddMenu />
      </header>
      <SectionRouteTabs
        aria-label="Candidates"
        variant="underline"
        className="shrink-0 border-b border-line bg-surface px-4"
        tabs={tabItems}
        activeHref={activeHref}
      />
      <CandidatesBoard tab={activeTab} />
    </div>
  );
}

export default function CandidatesPage() {
  return (
    <Suspense fallback={null}>
      <CandidatesPageBody />
    </Suspense>
  );
}
