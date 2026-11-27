"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import {
  InventoryReportsTable,
  InventoryTypesTable,
  useOpenInventoryAssetReportsCount,
} from "@/features/inventory-assets";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { useTabbedTableTabs } from "@/widgets/section-table-command-bar";

const TAB_PARAM = "tab";
/** The Reports tab's filter panel (`?filters=`) — meaningless on the Types tab. */
const FILTERS_PARAM = "filters";

type InventoryTab = "types" | "reports";

/** A tab href without the Reports panel's `?filters=`, so it doesn't follow a switch to Types. */
const withoutFiltersParam = (href: string): string => {
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  if (!params.has(FILTERS_PARAM)) return href;
  params.delete(FILTERS_PARAM);
  const rest = params.toString();
  return rest ? `${path}?${rest}` : (path ?? href);
};

/**
 * Fleet › Inventory (Figma 6611:146296) on the page header standard
 * (docs/guides/detail-view-standard.md): the 54px title over a `?tab=` strip —
 * **Types** (the per-type table; a row opens the type's page,
 * `/fleet/inventory/[assetTypeUuid]`) and **Reports** (drivers' lost / damaged
 * reports, the open ones counted on the tab) — then one white panel holding
 * the active tab's toolbar and table, each in its own boundary.
 * A row's Download is the `inventory_assets` export filtered to the type —
 * wired here, a feature may not import the export feature (FSD).
 */
export default function InventoryPage() {
  const searchParams = useSearchParams();
  const canRead = useCan(PERMISSIONS.INVENTORY_ASSET_READ);
  const openReports = useOpenInventoryAssetReportsCount({ enabled: canRead });

  const { onExportAll, isExportDisabled } = useTableExport(EXPORT_TABLE_KEYS.inventory_assets);
  const exportType = useCallback(
    (assetTypeUuid: string) =>
      onExportAll(undefined, {
        filters: JSON.stringify({ "asset_type.uuid": { $eq: assetTypeUuid } }),
      }),
    [onExportAll],
  );

  const tabs = useMemo(
    () => [
      { value: "types" as const, label: "Types" },
      ...(canRead
        ? [{ value: "reports" as const, label: "Reports", count: openReports.data }]
        : []),
    ],
    [canRead, openReports.data],
  );
  const tabParam = searchParams.get(TAB_PARAM);
  const activeTab: InventoryTab = tabs.find((tab) => tab.value === tabParam)?.value ?? "types";

  const { tabItems: rawTabItems, activeHref: rawActiveHref } = useTabbedTableTabs({
    param: TAB_PARAM,
    tabs,
    activeTab,
  });
  const tabItems = useMemo(
    () =>
      rawTabItems.map((item) =>
        item.value === "reports" ? item : { ...item, href: withoutFiltersParam(item.href) },
      ),
    [rawTabItems],
  );
  const activeHref = activeTab === "reports" ? rawActiveHref : withoutFiltersParam(rawActiveHref);

  return (
    <SectionPage>
      <SectionPageHeader title="Inventory" bordered={false} />
      <SectionRouteTabs
        className="px-4"
        aria-label="Inventory sections"
        variant="underline"
        tabs={tabItems}
        activeHref={activeHref}
      />
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className="flex min-h-0 flex-1 flex-col bg-surface p-3">
          <ReportingBoundary key={activeTab} name={`fleet-inventory-${activeTab}`}>
            {activeTab === "reports" ? (
              <InventoryReportsTable />
            ) : (
              <InventoryTypesTable onExportType={isExportDisabled ? undefined : exportType} />
            )}
          </ReportingBoundary>
        </div>
      </div>
    </SectionPage>
  );
}
