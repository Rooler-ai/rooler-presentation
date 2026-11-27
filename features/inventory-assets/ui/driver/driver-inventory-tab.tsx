"use client";

import { useCallback, useMemo } from "react";

import { inventoryAssetsInventoryAssetsQueryConfig } from "@/shared/api/generated/inventory-assets/inventory-assets";
import { formatMoney } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DetailPageSection } from "@/shared/ui/detail";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconDownload01 } from "@/shared/ui/icons";
import { QueryFilterError, supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { useInfiniteInventoryAssetsQuery } from "../../hooks/use-inventory-assets-query";
import { useInventoryTypeSummaryQuery } from "../../hooks/use-inventory-type-summary";
import { useInventoryActionDialogs, useInventoryRowDialogs } from "../dialogs";
import { getInventoryTypeColumns } from "../type-page/inventory-type-columns";

/** The querykit path of the asset → responsible driver relation; the query-config decides whether it filters. */
const DRIVER_FILTER_FIELD = "responsible_driver.uuid";

export interface DriverInventoryTabProps {
  driverUuid: string;
  /**
   * The panel's Download: the driver's assets as a file — the route wires the
   * `inventory_assets` export and gets the querykit `filters` to send.
   */
  onExport?: (filters: string) => void;
}

/**
 * Inventory tab of the driver detail page (Figma 6738:164663): "What this
 * driver is responsible for" — the assets out in their name
 * (`responsible_driver.uuid`), with the sum of their values on file in the
 * panel's corner beside Download, in the frame's columns: asset, type, the
 * driver and the unit, From / To (the open stint), status, the receipt's
 * e-sign state, value, the actions. What is still out matters at
 * offboarding — the Return pill is the way back.
 */
export function DriverInventoryTab(props: DriverInventoryTabProps) {
  // Its own boundary: the driver page has no segment error.tsx, so a failure
  // here must not take the header and the other tabs with it.
  return (
    <ReportingBoundary name="driver-inventory-tab" fallbackClassName="m-4">
      <DriverInventoryTabContent {...props} />
    </ReportingBoundary>
  );
}

function DriverInventoryTabContent({ driverUuid, onExport }: DriverInventoryTabProps) {
  const router = useScopedRouter();
  const config = useQueryConfig("inventory-assets", inventoryAssetsInventoryAssetsQueryConfig);
  const queryConfig = config.data;
  const canScope = supportsFilter(queryConfig, DRIVER_FILTER_FIELD, "$eq");
  // The config is there but the path doesn't filter: nothing here can be listed per driver.
  const scopeBlocked = Boolean(queryConfig) && !canScope;
  const filters = canScope
    ? JSON.stringify({ [DRIVER_FILTER_FIELD]: { $eq: driverUuid } })
    : undefined;

  const list = useInfiniteInventoryAssetsQuery({ filters, enabled: canScope });
  // The value on file: the summary's total under the driver filter. Read only
  // once scoped — unscoped, the key is the landing's org-wide summary.
  const summary = useInventoryTypeSummaryQuery({ filters, enabled: canScope });
  const valueOnFile = canScope && summary.data ? summary.data.value : null;
  const chipValue =
    summary.isError || config.isError || scopeBlocked
      ? "—"
      : valueOnFile === null
        ? "…"
        : formatMoney(valueOnFile);

  const canUpdate = useCan(PERMISSIONS.INVENTORY_ASSET_UPDATE);
  const { onEdit, onDelete, dialogs: rowDialogs } = useInventoryRowDialogs();
  const { onAction, dialogs: actionDialogs } = useInventoryActionDialogs();
  const columns = useMemo(
    () =>
      getInventoryTypeColumns({
        tab: "assigned",
        withStintDates: true,
        onEdit,
        onDelete,
        onAction: canUpdate ? onAction : undefined,
      }),
    [onEdit, onDelete, canUpdate, onAction],
  );

  const retry = useCallback(() => {
    if (config.isError) void config.refetch();
    else void list.refetch();
  }, [config, list]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary">
      <DetailPageSection
        title="What this driver is responsible for"
        // The frame's corner (6738:164663): the value chip, then Download.
        action={
          <span className="flex items-center gap-2">
            {/* Two cells in one 36px pill: the label on the secondary background, the sum on white. */}
            <span className="inline-flex h-9 items-stretch overflow-hidden rounded-[10px] border border-line text-sm/5 font-medium">
              <span className="flex items-center bg-surface-secondary px-2 text-label-secondary">
                Value on file:
              </span>
              <span className="flex items-center px-2 text-label tabular-nums">{chipValue}</span>
            </span>
            {onExport && filters ? (
              <Button
                variant="outline"
                className="h-9 rounded-[10px] px-3"
                onClick={() => onExport(filters)}
              >
                <IconDownload01 className="size-4" aria-hidden />
                Download
              </Button>
            ) : null}
          </span>
        }
      >
        {scopeBlocked ? (
          <p className="py-6 text-center text-sm text-label-secondary">
            Assets cannot be listed per driver yet.
          </p>
        ) : (
          <DataGridTable
            tableId="driver-inventory"
            autoHeight
            compactLayout
            columns={columns}
            data={list.rows}
            getRowId={(row) => row.uuid}
            onRowClick={(row) => router.push(`/fleet/inventory/${row.asset_type.uuid}/${row.uuid}`)}
            isLoading={list.isLoading || config.isLoading}
            fetchNextPage={() => void list.fetchNextPage()}
            hasNextPage={Boolean(list.hasNextPage)}
            isFetchingNextPage={list.isFetchingNextPage}
            renderToolbar={() => null}
            emptyState={
              config.isError
                ? "The driver's assets could not be loaded."
                : "Nothing is out in this driver's name."
            }
            renderBeforeBody={
              <QueryFilterError
                isError={list.isError || config.isError}
                error={list.error ?? config.error}
                fallback="Failed to load the driver's assets"
                onRetry={retry}
                isRetrying={list.isFetching || config.isFetching}
              />
            }
          />
        )}
      </DetailPageSection>
      {rowDialogs}
      {actionDialogs}
    </div>
  );
}
