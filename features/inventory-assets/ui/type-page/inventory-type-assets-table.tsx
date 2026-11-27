"use client";

import { useMemo, useState } from "react";

import { inventoryAssetsInventoryAssetsQueryConfig } from "@/shared/api/generated/inventory-assets/inventory-assets";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ExpandableSearch,
  SegmentedControl,
  toolbarIconButtonClass,
  useScopedRouter,
} from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  supportsFilter,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { useInfiniteInventoryAssetsQuery } from "../../hooks/use-inventory-assets-query";
import { INVENTORY_TABS, type InventoryTabValue } from "../../model/status";
import { inventoryTabFilterJson } from "../../model/tab-filter";
import { useInventoryActionDialogs, useInventoryRowDialogs } from "../dialogs";
import { getInventoryTypeColumns } from "./inventory-type-columns";

/** The querykit path of the asset → type relation; the query-config decides whether it filters. */
const TYPE_FILTER_FIELD = "asset_type.uuid";

/** The page's identity and its tabs own these; the quick filters don't offer them again. */
const QUICK_FILTER_EXCLUDE = ["status", TYPE_FILTER_FIELD];

export interface InventoryTypeAssetsTableProps {
  assetTypeUuid: string;
  tab: InventoryTabValue;
  onTabChange: (tab: InventoryTabValue) => void;
}

/**
 * The type page's panel (Figma 6614:147220 / 6615:148907): the Assigned |
 * No assigned tabs and the backend's quick filters on the left of the grid's
 * toolbar, the search and the filter button on the right, then one type's
 * assets. The type and the tab are clauses pinned on top of the toolbar's
 * filters, through the runtime query-config: the request waits until the
 * config confirms both paths filter, rather than listing every asset as one
 * type's. The row pills' dialogs are mounted here.
 */
export function InventoryTypeAssetsTable({
  assetTypeUuid,
  tab,
  onTabChange,
}: InventoryTypeAssetsTableProps) {
  const [search, setSearch] = useState("");
  const router = useScopedRouter();

  const {
    data: queryConfig,
    isLoading: isConfigLoading,
    isError: isConfigError,
    error: configError,
    refetch: refetchConfig,
    isFetching: isConfigFetching,
  } = useQueryConfig("inventory-assets", inventoryAssetsInventoryAssetsQueryConfig);
  const { rules, setRules } = useUrlFilterRules("inventory_filters");
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const canFilterByType = supportsFilter(queryConfig, TYPE_FILTER_FIELD, "$eq");
  const typeFilter = canFilterByType
    ? JSON.stringify({ [TYPE_FILTER_FIELD]: { $eq: assetTypeUuid } })
    : undefined;
  const tabFilter = useMemo(
    () => inventoryTabFilterJson(tab, (field, op) => supportsFilter(queryConfig, field, op)),
    [tab, queryConfig],
  );
  const ready = Boolean(queryConfig) && canFilterByType && tabFilter !== null;
  // The later argument wins per field: the toolbar's filters first, then the
  // tab's status clause, then the type pin — a Status or Asset type rule from
  // the panel can never show another tab's or another type's assets here.
  const filters = mergeFiltersJson(mergeFiltersJson(panelFilters, tabFilter), typeFilter);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteInventoryAssetsQuery({
    filters,
    search: search.trim() || undefined,
    enabled: ready,
  });

  const canUpdate = useCan(PERMISSIONS.INVENTORY_ASSET_UPDATE);
  const { onEdit, onDelete, dialogs: rowDialogs } = useInventoryRowDialogs();
  const { onAction, dialogs: actionDialogs } = useInventoryActionDialogs();

  const columns = useMemo(
    () =>
      getInventoryTypeColumns({
        tab,
        onEdit,
        onDelete,
        onAction: canUpdate ? onAction : undefined,
      }),
    [tab, onEdit, onDelete, canUpdate, onAction],
  );

  if (queryConfig && !ready) {
    return (
      <p className="py-6 text-center text-sm text-label-secondary">
        Assets cannot be listed by type yet.
      </p>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId={`inventory-type-${tab}`}
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        onRowClick={(row) => router.push(`/fleet/inventory/${assetTypeUuid}/${row.uuid}`)}
        isLoading={isLoading || isConfigLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        emptyState={
          isConfigError
            ? "The assets could not be loaded."
            : search
              ? "No asset matches the search."
              : tab === "assigned"
                ? "Nothing of this type is out on a unit."
                : "Nothing of this type is in stock, at the shop or retired."
        }
        renderToolbarLeft={() => (
          <>
            <SegmentedControl
              size="md"
              ariaLabel="Assets by whether they are out"
              value={tab}
              onValueChange={onTabChange}
              options={INVENTORY_TABS}
            />
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              exclude={QUICK_FILTER_EXCLUDE}
            />
          </>
        )}
        renderToolbarEnd={
          <>
            <ExpandableSearch
              value={search}
              onChange={setSearch}
              placeholder="Search assets…"
              alwaysOpen
              className="w-[200px]"
            />
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
          </>
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError || isConfigError}
              error={listError ?? configError}
              fallback="Failed to load the assets"
              onRetry={() => void (isConfigError ? refetchConfig() : refetchList())}
              isRetrying={isListFetching || isConfigFetching}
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
      {rowDialogs}
      {actionDialogs}
    </div>
  );
}
