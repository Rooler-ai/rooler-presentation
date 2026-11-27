"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";

import { SegmentedControl, useScopedRouter } from "@/shared/ui";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import {
  CYBER_DEFENSE_TABS,
  CYBER_DEFENSE_TAB_LABELS,
  MAIL_SECURITY_TAB_PARAM,
  cyberDefenseHref,
  isCyberDefenseTab,
  pickCyberDefenseTab,
  type CyberDefenseTab,
} from "../model/tabs";
import { AdvisoriesTab } from "./advisories/advisories-tab";
import { OverviewTab } from "./overview/overview-tab";

const TAB_CONTENT: Record<CyberDefenseTab, () => ReactNode> = {
  overview: () => <OverviewTab />,
  advisories: () => <AdvisoriesTab />,
};

/** The line under each tab's name. */
const TAB_DESCRIPTIONS: Record<CyberDefenseTab, string> = {
  overview: "What was scanned and caught this week, the trend, and the latest weekly digest.",
  advisories: "Scams and attacks going around, from Rooler and from your organization.",
};

const TAB_OPTIONS = CYBER_DEFENSE_TABS.map((value) => ({
  value,
  label: CYBER_DEFENSE_TAB_LABELS[value],
}));

/**
 * Cyber defense (`/{org}/cyber-defense`, where the weekly digest links — no
 * `?company=`; organization-level): Overview (stats + the latest digest, with
 * the Me / Organization switch for `mail_security:read`) and Advisories (the
 * org's own managed below with `mail_security:manage`), one per `?tab=`,
 * switched with `router.replace`. Each tab sits in its own `ReportingBoundary`.
 */
export function CyberDefensePage() {
  const router = useScopedRouter();
  const tab = pickCyberDefenseTab(useSearchParams().get(MAIL_SECURITY_TAB_PARAM));

  const onTabChange = (next: string) => {
    if (!isCyberDefenseTab(next) || next === tab) return;
    router.replace(cyberDefenseHref(next), { scroll: false });
  };

  return (
    <SectionPage>
      <SectionPageHeader title="Cyber defense" />
      {/* The settings page column: full width, the tab switch in its header (as
          Settings › Mail security), not in the page's top bar. */}
      <div className="flex min-h-full w-full flex-col gap-3 px-4 pt-4 pb-8">
        <SettingsPageHeader
          title={CYBER_DEFENSE_TAB_LABELS[tab]}
          description={TAB_DESCRIPTIONS[tab]}
          actions={
            <SegmentedControl
              ariaLabel="Cyber defense section"
              value={tab}
              onValueChange={onTabChange}
              options={TAB_OPTIONS}
            />
          }
        />
        <ReportingBoundary key={tab} name={`cyber-defense-${tab}`}>
          {TAB_CONTENT[tab]()}
        </ReportingBoundary>
      </div>
    </SectionPage>
  );
}
