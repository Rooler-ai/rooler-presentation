"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";

import { SegmentedControl, useScopedRouter } from "@/shared/ui";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import type { RecurringChargeTargetKind } from "../model/recurring-charge";
import { RecurringChargesTable } from "./recurring-charges-table";

const TAB_PARAM = "tab";
const PAGE_PATH = "/company-settings/recurring-charges";

/**
 * A charge targets at most one of driver / truck / trailer — a driver charge
 * deducts from a settlement, a truck/trailer charge becomes a company
 * payment. One tab per target instead of one flat list, so "New" always
 * knows which kind to create.
 */
const RECURRING_CHARGES_TABS = [
  { value: "driver", label: "Driver" },
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const satisfies ReadonlyArray<{ value: RecurringChargeTargetKind; label: string }>;

type RecurringChargesTabValue = (typeof RECURRING_CHARGES_TABS)[number]["value"];

const isRecurringChargesTabValue = (value: string | null): value is RecurringChargesTabValue =>
  RECURRING_CHARGES_TABS.some((tab) => tab.value === value);

/**
 * Administration › Recurring charges: every charge that repeats on each
 * settlement, one `?tab=` per target kind (Driver by default). Each tab keeps
 * its own `<tab>_filters` param.
 */
export function RecurringChargesPage({
  sectionTabs,
}: {
  /**
   * A switch the route draws between the header and the table — the Drivers /
   * Employees tabs: employee charges are another feature, so the page under
   * `app/` composes the two.
   */
  sectionTabs?: ReactNode;
} = {}) {
  const router = useScopedRouter();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get(TAB_PARAM);
  const activeTab: RecurringChargesTabValue = isRecurringChargesTabValue(tabParam)
    ? tabParam
    : "driver";

  const selectTab = (tab: RecurringChargesTabValue) => {
    if (tab === activeTab) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, tab);
    router.replace(`${PAGE_PATH}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Recurring charges"
        description="Charges that repeat on every settlement: driver deductions, and truck or trailer payments."
        actions={
          <SegmentedControl
            ariaLabel="Recurring charges"
            value={activeTab}
            onValueChange={selectTab}
            options={RECURRING_CHARGES_TABS}
          />
        }
      />
      {sectionTabs}
      <RecurringChargesTable
        key={activeTab}
        targetKind={activeTab}
        filtersParamKey={`${activeTab}_filters`}
        autoHeight
      />
    </div>
  );
}
