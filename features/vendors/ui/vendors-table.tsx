"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { vendorsVendorQueryConfig } from "@/shared/api/generated/vendors/vendors";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useInfiniteVendorsQuery } from "@/entities/vendor";
import { getVendorColumns } from "./columns";
import { SearchField, toolbarIconButtonClass } from "@/shared/ui";

/** column.id → backend sort field; пересекается с `query-config.sortable`. */
const VENDOR_SORT_FIELDS: SortFieldMap = {
  name: "name",
  vendorType: "vendor_type",
  email: "email",
  phone: "phone",
  status: "is_active",
};

export interface VendorsTableProps {
  /** Omit when the user lacks `vendor:create` — the CTA is not rendered. */
  onNewVendor?: () => void;
  /** Задаётся в `app/` — обёртка тулбара (command bar с табами секции). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

export function VendorsTable({ onNewVendor, renderToolbar }: VendorsTableProps) {
  const { vendorPageHref } = useEntityDetailUrlOpeners();
  const canCreate = useCan(PERMISSIONS.VENDOR_CREATE);

  // ── Server-side filters (driven by query-config, synced to URL) ─────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "vendors",
    vendorsVendorQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(VENDOR_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // ── Text search (Figma 4045:86973) — debounced before it hits the server ──
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteVendorsQuery({
    search: search || undefined,
    filters,
    sort: sortParam,
  });

  const columns = useMemo(
    () =>
      withServerSortability(
        getVendorColumns({ vendorHref: vendorPageHref }),
        VENDOR_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [vendorPageHref, queryConfig?.sortable],
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load vendors"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="vendors-table-main"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          // Everything on the right (Figma 4045:86971): the search box, the
          // filter square, the table-settings gear, then the CTA. The left
          // cluster is empty — the quick filters were dropped from the design.
          columns={columns}
          data={rows}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          renderToolbar={renderToolbar}
          enableSelection={true}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search vendors"
              className="w-[240px]"
            />
          )}
          renderToolbarEnd={
            /* Filtering keeps its own button; sorting lost its separate one —
               the column headers carry it, same as every table on this shell. */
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
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          }
          renderToolbarAfterSettings={
            onNewVendor && canCreate ? (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                onClick={onNewVendor}
              >
                <Plus className="mr-1.5 size-4" />
                Add vendor
              </Button>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}

export default React.memo(VendorsTable);
