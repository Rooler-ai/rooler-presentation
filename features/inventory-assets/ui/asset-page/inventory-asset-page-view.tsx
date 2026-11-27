"use client";

import { useCallback, useMemo, type ReactNode } from "react";

import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { useRecordTab } from "@/shared/hooks/use-record-tab";
import { isNotFoundError } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailPageHeader,
  SegmentedControl,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { NotInSelectionFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import {
  IconArrowNarrowLeft,
  IconArrowNarrowRight,
  IconDownload01,
  IconEdit02,
  IconRefreshCw,
  IconReverseLeft,
  IconSwitchHorizontal02,
  IconTrash01,
} from "@/shared/ui/icons";

import { useSendInventoryAssetForSignatureMutation } from "../../hooks/use-inventory-asset-actions";
import {
  useInventoryAssetHistoryQuery,
  useInventoryAssetQuery,
} from "../../hooks/use-inventory-asset-queries";
import { currentStint, openStintFacts, receiptNotice, remindersLabel } from "../../model/history";
import { inventoryAssetActions, type InventoryAssetAction } from "../../model/status";
import { useInventoryActionDialogs, useInventoryRowDialogs } from "../dialogs";
import { getInventoryHistoryColumns } from "./inventory-history-columns";
import { InventoryAssetRail } from "./inventory-asset-rail";

const TABS = [
  { value: "history", label: "History" },
  { value: "documents", label: "Documents" },
] as const;
type TabValue = (typeof TABS)[number]["value"];
const TAB_VALUES = TABS.map((tab) => tab.value) as readonly TabValue[];

const ACTION_BUTTONS: Record<
  InventoryAssetAction,
  { label: string; icon: typeof IconSwitchHorizontal02 }
> = {
  return: { label: "Return", icon: IconReverseLeft },
  move: { label: "Move", icon: IconSwitchHorizontal02 },
  assign: { label: "Assign", icon: IconArrowNarrowRight },
  set_status: { label: "Status", icon: IconRefreshCw },
};

export interface InventoryAssetPageViewProps {
  assetUuid: string;
  /** Back to the type's page (the route knows the type). */
  onBack: () => void;
  /** After the asset is deleted: the route leaves the page. */
  onDeleted?: () => void;
  /**
   * The Documents tab: the asset's folders (Photos · Receipts · Other) as
   * `EntityDocumentTiles ownerType="inventory_assets"` — injected from the app
   * layer because a feature may not import the widget (FSD).
   */
  documentsSlot?: ReactNode;
  /**
   * The History tab's Download: this asset's stints as a file (the
   * `inventory_asset_history` export). Wired by the route; absent = no button.
   */
  onExportHistory?: () => void;
}

/**
 * One asset's page (Figma 6629:150919 / 6629:152386): the header with ✎, 🗑
 * (off a unit only) and the pills the status allows; over the main column the
 * receipt notice while the open stint's receipt waits or was declined, with
 * **Resend**; then the panel with **History** (every stint, newest first,
 * and its Download) and **Documents** (the asset's folders, injected); the
 * rail with the picture, Asset info and Current assignment.
 */
export function InventoryAssetPageView({
  assetUuid,
  onBack,
  onDeleted,
  documentsSlot,
  onExportHistory,
}: InventoryAssetPageViewProps) {
  const { activeTab, goToTab } = useRecordTab(TAB_VALUES, "history");
  const canUpdate = useCan(PERMISSIONS.INVENTORY_ASSET_UPDATE);
  const assetQuery = useInventoryAssetQuery(assetUuid);
  const historyQuery = useInventoryAssetHistoryQuery(assetUuid);
  const asset = assetQuery.data ?? null;
  useBreadcrumbLabel(assetUuid, asset?.name ?? null);

  const {
    onEdit,
    onDelete,
    dialogs: rowDialogs,
  } = useInventoryRowDialogs({
    onDeleted: () => onDeleted?.(),
  });
  const { onAction, dialogs: actionDialogs } = useInventoryActionDialogs();
  const resend = useSendInventoryAssetForSignatureMutation();

  const history = useMemo(() => historyQuery.data ?? [], [historyQuery.data]);
  const stint = useMemo(() => currentStint(history), [history]);
  // Only an asset that is out has an open stint to speak of.
  const facts = useMemo(
    () => (asset?.status === "in_use" ? openStintFacts(asset, stint) : null),
    [asset, stint],
  );
  const driverName = asset?.responsible_driver?.name ?? stint?.responsible_driver?.name ?? null;
  const notice = useMemo(() => receiptNotice(facts, driverName), [facts, driverName]);
  const appliesTo = asset?.asset_type.applies_to ?? null;
  const columns = useMemo(
    () => getInventoryHistoryColumns({ assetUuid, appliesTo }),
    [assetUuid, appliesTo],
  );
  const onTabChange = useCallback((tab: TabValue) => goToTab(tab), [goToTab]);

  if (assetQuery.isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
        <DetailPageHeader title="Asset" onBack={onBack}>
          <Skeleton className="h-9 w-[176px] rounded-[10px]" />
        </DetailPageHeader>
        <DetailTabColumns
          className="pt-1"
          rail={<Skeleton className="h-64 rounded-none xl:h-full" />}
        >
          <Skeleton className="h-80 rounded-none xl:h-auto xl:min-h-full" />
        </DetailTabColumns>
      </div>
    );
  }

  if (assetQuery.isError && isNotFoundError(assetQuery.error)) {
    return (
      <NotInSelectionFallback
        title="Asset not found in the selected companies"
        description="This asset may belong to a company that isn't selected, or it was deleted."
        backHref="/fleet/inventory"
        className="m-4"
      />
    );
  }

  if (assetQuery.isError || !asset) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This asset could not be loaded.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void assetQuery.refetch()}>
            Retry
          </Button>
          <Button variant="outline" onClick={onBack}>
            <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back
          </Button>
        </div>
      </div>
    );
  }

  const actions = canUpdate ? inventoryAssetActions(asset.status) : [];

  // The same call that sent it (BAC-521, ask 8): a waiting receipt is e-mailed
  // once more, a declined one becomes a new request; the 409 reads as it comes.
  const sendReceiptAgain = () =>
    resend.mutate(
      { uuid: asset.uuid, body: { kind: "receipt" } },
      {
        onSuccess: () =>
          showSuccessToast(
            driverName ? `Receipt sent to ${driverName} again` : "Receipt sent again",
          ),
        onError: (error) => showApiErrorToast(error, "Couldn't send the receipt again."),
      },
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <DetailPageHeader title={asset.name} onBack={onBack}>
        {onEdit ? (
          <Button
            variant="outline"
            size="icon"
            className="size-9 rounded-[10px]"
            onClick={() => onEdit(asset)}
            aria-label="Edit"
            title="Edit"
          >
            <IconEdit02 className="size-4" aria-hidden />
          </Button>
        ) : null}
        {onDelete && asset.status !== "in_use" ? (
          <Button
            variant="outline"
            size="icon"
            className="size-9 rounded-[10px]"
            onClick={() => onDelete(asset)}
            aria-label="Delete"
            title="Delete"
          >
            <IconTrash01 className="size-4" aria-hidden />
          </Button>
        ) : null}
        {actions.map((action) => {
          const { label, icon: Icon } = ACTION_BUTTONS[action];
          return (
            <Button
              key={action}
              variant="outline"
              className="h-9 rounded-[10px] px-3"
              onClick={() => onAction(asset, action)}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Button>
          );
        })}
      </DetailPageHeader>

      <DetailTabColumns
        className="pt-1"
        rail={<InventoryAssetRail asset={asset} stint={stint} facts={facts} />}
      >
        {notice ? (
          <div className="bg-surface p-3">
            <div className="flex min-h-12 items-center justify-between gap-3 rounded-[14px] border border-line bg-surface-card py-1.5 pr-1.5 pl-3">
              <div className="flex min-w-0 flex-col">
                {/* Waiting and declined both read red in the frame (6629:151551). */}
                <p className="text-sm/5 font-medium text-accent-red">{notice.text}</p>
                {notice.reminders ? (
                  <p className="text-xs/4 font-medium text-label-tertiary">
                    {remindersLabel(notice.reminders.count)}
                    {notice.reminders.lastAt
                      ? `, last on ${formatDate(notice.reminders.lastAt)}`
                      : ""}
                    .
                  </p>
                ) : null}
              </div>
              {canUpdate ? (
                <Button
                  variant="outline"
                  className="h-9 shrink-0 rounded-[10px] px-3"
                  disabled={resend.isPending}
                  onClick={sendReceiptAgain}
                >
                  {resend.isPending
                    ? "Sending…"
                    : notice.action === "resend"
                      ? "Resend"
                      : "Send again"}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        <section className="flex min-h-0 flex-1 flex-col gap-3 bg-surface p-3 xl:min-h-full">
          <div className="flex items-center justify-between gap-2">
            <SegmentedControl
              size="md"
              ariaLabel="Asset sections"
              value={activeTab}
              onValueChange={onTabChange}
              options={TABS}
            />
            {activeTab === "history" && onExportHistory ? (
              <Button
                variant="outline"
                className="h-9 rounded-[10px] px-3"
                onClick={onExportHistory}
              >
                <IconDownload01 className="size-4" aria-hidden />
                Download
              </Button>
            ) : null}
          </div>
          {activeTab === "history" ? (
            // Keyed per tab: the two boundaries sit in the same slot, and without
            // a key React would carry one instance (and a caught error) across.
            <ReportingBoundary
              key="history"
              name="inventory-asset-history"
              variant="compact"
              fallbackClassName="h-64"
            >
              <DataGridTable
                tableId="inventory-asset-history"
                autoHeight
                compactLayout
                columns={columns}
                data={history}
                getRowId={(row) => row.uuid}
                isLoading={historyQuery.isLoading}
                renderToolbar={() => null}
                emptyState={
                  historyQuery.isError ? (
                    <span className="inline-flex items-center gap-3">
                      Couldn’t load the history.
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void historyQuery.refetch()}
                      >
                        Retry
                      </Button>
                    </span>
                  ) : (
                    "This asset has never been given out."
                  )
                }
              />
            </ReportingBoundary>
          ) : (
            <ReportingBoundary
              key="documents"
              name="inventory-asset-documents"
              variant="compact"
              fallbackClassName="h-64"
            >
              {documentsSlot}
            </ReportingBoundary>
          )}
        </section>
      </DetailTabColumns>

      {rowDialogs}
      {actionDialogs}
    </div>
  );
}
