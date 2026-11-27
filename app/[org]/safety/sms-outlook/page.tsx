"use client";

import {
  SmsOutlookProvider,
  SmsOutlookView,
  useSmsOutlookViews,
  type SmsView,
} from "@/features/safety-sms-outlook";
import { PageHeaderTabs } from "@/shared/ui";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { useTabbedTableTabs } from "@/widgets/section-table-command-bar";

/**
 * Safety › SMS outlook — the page header with its tabs (Overview · Records ·
 * Month by month as card pills under the title, the header standard of the
 * record pages), then white panels 4px apart on the secondary background, as
 * the Violations board. The
 * outlook and its scenario live above the views, so switching tabs keeps them.
 */
export default function SafetySmsOutlookPage() {
  const { view, tabs, param } = useSmsOutlookViews();
  const { tabItems, activeHref } = useTabbedTableTabs({ param, tabs, activeTab: view });
  const hrefs = Object.fromEntries(tabItems.map((tab) => [tab.value, tab.href])) as Partial<
    Record<SmsView, string>
  >;

  return (
    <SectionPage>
      <SectionPageHeader
        title="SMS outlook"
        tabs={<PageHeaderTabs label="SMS outlook views" tabs={tabItems} activeHref={activeHref} />}
      />
      <SmsOutlookProvider>
        <SmsOutlookView view={view} hrefs={hrefs} />
      </SmsOutlookProvider>
    </SectionPage>
  );
}
