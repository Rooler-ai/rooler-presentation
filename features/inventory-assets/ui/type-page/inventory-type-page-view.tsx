"use client";

import { useCallback, useMemo, useState } from "react";

import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { useRecordTab } from "@/shared/hooks/use-record-tab";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailPageHeader } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowNarrowLeft, IconDownload01, IconPlus } from "@/shared/ui/icons";

import { useInventoryAssetTypesQuery } from "../../hooks/use-asset-types-query";
import { useInventoryTypeSummaryQuery } from "../../hooks/use-inventory-type-summary";
import { INVENTORY_TAB_VALUES, type InventoryTabValue } from "../../model/status";
import { summaryForType } from "../../model/summary";
import { InventoryAssetFormDialog } from "../inventory-asset-form-dialog";
import { InventoryTypeAssetsTable } from "./inventory-type-assets-table";
import { InventoryTypeCards } from "./inventory-type-cards";

export interface InventoryTypePageViewProps {
  assetTypeUuid: string;
  onBack: () => void;
  /**
   * The header's Download: the type's assets as a file (the `inventory_assets`
   * export filtered to the type). Wired by the route; absent = no button.
   */
  onExport?: () => void;
}

/**
 * One asset type's page (Figma 6614:147220 / 6615:148907): the header with
 * the back arrow, Download and "+ Add asset", the four cards, then the panel
 * with the Assigned | No assigned tabs and the assets. The type's name comes from the organization's
 * catalogue; a retired type with assets left still opens through the figures.
 */
export function InventoryTypePageView({
  assetTypeUuid,
  onBack,
  onExport,
}: InventoryTypePageViewProps) {
  const { activeTab, goToTab } = useRecordTab(INVENTORY_TAB_VALUES, "assigned");
  const canCreate = useCan(PERMISSIONS.INVENTORY_ASSET_CREATE);
  const [createOpen, setCreateOpen] = useState(false);

  const types = useInventoryAssetTypesQuery();
  const summary = useInventoryTypeSummaryQuery();
  const type = types.data?.find((item) => item.uuid === assetTypeUuid) ?? null;
  const typeSummary = useMemo(
    () => summaryForType(summary.data?.summaries ?? [], assetTypeUuid),
    [summary.data, assetTypeUuid],
  );
  const name = type?.name ?? typeSummary?.assetType.name ?? null;
  const appliesTo = type?.applies_to ?? typeSummary?.assetType.applies_to ?? null;
  useBreadcrumbLabel(assetTypeUuid, name);

  const onTabChange = useCallback((tab: InventoryTabValue) => goToTab(tab), [goToTab]);

  const isResolving = !name && (types.isLoading || summary.isLoading);
  if (!name && !isResolving && (types.isError || summary.isError)) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This asset type could not be loaded.</p>
        <Button
          variant="outline"
          onClick={() => {
            void types.refetch();
            void summary.refetch();
          }}
        >
          Retry
        </Button>
      </div>
    );
  }
  if (!name && !isResolving) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This asset type could not be found.</p>
        <Button variant="outline" onClick={onBack}>
          <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back to inventory
        </Button>
      </div>
    );
  }

  return (
    // The page header standard, with the frame's header block (6614:147401):
    // the title row with its rule, the cards strip with its own, then 4px of
    // the secondary background, then the white panel with the tabs and the grid.
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <DetailPageHeader title={name ?? "Inventory"} onBack={onBack}>
        {onExport ? (
          <Button variant="outline" className="h-9 rounded-[10px] px-3" onClick={onExport}>
            <IconDownload01 className="size-4" aria-hidden />
            Download
          </Button>
        ) : null}
        {canCreate ? (
          <Button
            className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
            onClick={() => setCreateOpen(true)}
          >
            <IconPlus className="mr-1.5 size-4" aria-hidden />
            Add asset
          </Button>
        ) : null}
      </DetailPageHeader>

      {isResolving ? (
        <div className="flex gap-2 border-b border-line bg-surface px-4 py-3">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-[70px] w-[232px] rounded-xl" />
          ))}
        </div>
      ) : (
        <InventoryTypeCards
          summary={typeSummary}
          isLoading={summary.isLoading}
          isError={summary.isError}
        />
      )}

      <div className="mt-1 flex min-h-0 flex-1 flex-col bg-surface p-3">
        <InventoryTypeAssetsTable
          assetTypeUuid={assetTypeUuid}
          tab={activeTab}
          onTabChange={onTabChange}
        />
      </div>

      <InventoryAssetFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultAssetTypeUuid={assetTypeUuid}
        defaultAssetTypeName={name}
        defaultAppliesTo={appliesTo}
      />
    </div>
  );
}
