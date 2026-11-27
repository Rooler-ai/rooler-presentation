"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { OnboardingProcessesTable } from "@/features/hr-onboarding";
import { OffboardingProcessesTable } from "@/features/hr-offboarding";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { Spinner } from "@/shared/ui/components/spinner";

const TAB_PARAM = "tab";

/**
 * Boarding — both directions of a driver's lifecycle in one place. The two
 * sides are separate backend domains (separate enums, separate templates), so
 * they're separate tables behind a tab rather than one merged list.
 */
const BOARDING_TABS = [
  { value: "onboarding", label: "Onboarding" },
  { value: "offboarding", label: "Offboarding" },
] as const;

type BoardingTabValue = (typeof BOARDING_TABS)[number]["value"];

const isBoardingTabValue = (value: string | null): value is BoardingTabValue =>
  BOARDING_TABS.some((tab) => tab.value === value);

function BoardingPageBody() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get(TAB_PARAM);
  const activeTab: BoardingTabValue = isBoardingTabValue(tabParam) ? tabParam : "onboarding";

  const buildHref = (tab: BoardingTabValue) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, tab);
    return `${pathname}?${params.toString()}`;
  };

  return (
    /* Edge to edge, like the rest of HR: the tenant shell pads every page, and
       this one cancels that padding so the title row and the tab strip run the
       full width — then puts it back around the table. The title row carries no
       rule of its own; the underline tabs under it are the rule. */
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[55px] shrink-0 items-center bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Boarding</h1>
      </header>

      <SectionRouteTabs
        aria-label="Boarding"
        variant="underline"
        className="shrink-0 bg-surface px-4"
        tabs={BOARDING_TABS.map((tab) => ({ href: buildHref(tab.value), label: tab.label }))}
        activeHref={buildHref(activeTab)}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-3 pb-4">
        {/* Each side means something different, and the two tab labels don't
            say which — kept, in the body where there is room for it. */}
        <p className="text-sm text-label-secondary">
          {activeTab === "offboarding"
            ? "Drivers on the way out — exit checklists, equipment return and access revocation."
            : "New hires walking through their onboarding template — track progress, complete tasks, and advance stages."}
        </p>
        {activeTab === "offboarding" ? <OffboardingProcessesTable /> : <OnboardingProcessesTable />}
      </div>
    </div>
  );
}

export default function BoardingProcessesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center py-16">
          <Spinner />
        </div>
      }
    >
      <BoardingPageBody />
    </Suspense>
  );
}
