"use client";

import { useCallback, useMemo, useState } from "react";

import { inventoryAssetsInventoryAssetReportsQueryConfig } from "@/shared/api/generated/inventory-assets/inventory-assets";
import type { InventoryAssetReportRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { toolbarIconButtonClass, useShowCompanyColumn } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  activeFieldCount,
  mergeFiltersJson,
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { useInfiniteInventoryAssetReportsQuery } from "../../hooks/use-inventory-asset-reports";
import {
  DEFAULT_REPORT_STATUS_FILTER,
  REPORT_STATUS_FILTERS,
  reportStatusFilterJson,
  type ReportStatusFilter,
} from "../../model/reports";
import { getInventoryReportColumns } from "./inventory-report-columns";
import { InventoryReportResolveDialog } from "./inventory-report-resolve-dialog";

/**
 * Fleet › Inventory › Reports: drivers' lost / damaged reports
 * (`GET /fleet/inventory-assets/reports`, newest first). The toolbar is the
 * status picker (Open by default — the ones to check) and the Filters panel
 * over the endpoint's query-config; an open report's Resolve opens the
 * resolve dialog (`inventory_asset:update`).
 */
export function InventoryReportsTable() {
  const [status, setStatus] = useState<ReportStatusFilter>(DEFAULT_REPORT_STATUS_FILTER);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "inventory-asset-reports",
    inventoryAssetsInventoryAssetReportsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const filters = mergeFiltersJson(reportStatusFilterJson(status), panelFilters);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteInventoryAssetReportsQuery({ filters });

  const canUpdate = useCan(PERMISSIONS.INVENTORY_ASSET_UPDATE);
  const showCompany = useShowCompanyColumn();
  const [resolving, setResolving] = useState<InventoryAssetReportRead | null>(null);
  // The dialog stays mounted while it fades out, so the report it shows survives the close.
  const [resolveOpen, setResolveOpen] = useState(false);
  const openResolve = useCallback((report: InventoryAssetReportRead) => {
    setResolving(report);
    setResolveOpen(true);
  }, []);

  const columns = useMemo(
    () =>
      getInventoryReportColumns({
        showCompany,
        showResolution: status !== "open",
        onResolve: canUpdate && status !== "resolved" ? openResolve : undefined,
      }),
    [showCompany, status, canUpdate, openResolve],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="inventory-asset-reports"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        // An error shows in the band above; never as "nothing to check".
        emptyState={
          isError
            ? "Couldn’t load the reports."
            : status === "open"
              ? "No open reports — nothing to check."
              : "No reports match."
        }
        renderToolbarRight={() => (
          <Select value={status} onValueChange={(v) => setStatus(v as ReportStatusFilter)}>
            <SelectTrigger
              className="h-9 w-36 rounded-[10px] border-line shadow-none"
              aria-label="Filter by status"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REPORT_STATUS_FILTERS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load the reports"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
      />

      <InventoryReportResolveDialog
        open={resolveOpen}
        onOpenChange={setResolveOpen}
        report={resolving}
      />
    </div>
  );
}
