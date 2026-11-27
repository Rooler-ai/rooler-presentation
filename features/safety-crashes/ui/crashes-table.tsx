"use client";

import { useMemo, useState, type ReactNode } from "react";

import {
  COMPANY_FAULT_FILTER_FIELD,
  COMPANY_FAULT_FILTER_OPTIONS,
  companyHref,
} from "@/entities/safety";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  ButtonsGroup,
  SearchField,
  companyColumn,
  toolbarIconButtonClass,
  toolbarQuickFilterItemClass,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import type { CrashRead } from "@/shared/api/generated/models";

import { useCrashesListQuery, useCrashesQueryConfig } from "../hooks/use-crash-queries";
import { CRASHES_SORT_FIELDS, getCrashesColumns } from "./crashes-columns";

/** Words for the incident file's fault decision in the filter panel and the quick filters. */
const FILTER_OPTIONS = { [COMPANY_FAULT_FILTER_FIELD]: COMPANY_FAULT_FILTER_OPTIONS };

/**
 * "All crashes" — every crash (one older than 3 years is listed as history,
 * handoff 42) on the standard data grid
 * (Figma 6066:92016), newest first, paged as it scrolls. The toolbar is the
 * Inspections board's: the board's tabs, the filter toggle and the
 * `query-config` quick filters on the left; search (the drivers, report and
 * police report numbers, place, VIN, truck) and the settings cell on the right
 * — no CSV of the list. Date, Where, Driver and Severity sort on the server
 * (what `query-config.sortable` lists); under several companies a Company
 * column names each crash's (BAC-494); a row opens the crash page.
 */
export function CrashesTable({ tabs }: { tabs: ReactNode }) {
  const router = useScopedRouter();
  const today = useMemo(() => new Date(), []);
  const { data: queryConfig, isLoading: isConfigLoading } = useCrashesQueryConfig();
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(CRASHES_SORT_FIELDS);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const list = useCrashesListQuery({ sort: sortParam, search, filters });
  const narrowed = Boolean(search) || rules.length > 0;
  const showCompany = useShowCompanyColumn();

  const columns = useMemo(() => {
    const base = getCrashesColumns(today);
    // After the date: whose crash it is, only when the selection spans companies.
    const all = showCompany
      ? [base[0]!, companyColumn<CrashRead>((crash) => crash.company), ...base.slice(1)]
      : base;
    return withServerSortability(all, CRASHES_SORT_FIELDS, queryConfig?.sortable);
  }, [today, showCompany, queryConfig?.sortable]);

  return (
    <DataGridTable
      tableId="safety-crashes"
      autoHeight
      // The two-line rows' height, so the loading rows are the loaded ones'.
      estimatedRowHeight={55}
      toolbarVariant="bar"
      compactLayout
      flushToolbar
      columns={columns}
      data={list.rows}
      getRowId={(crash) => crash.uuid}
      serverSorting={{ sorting, onSortingChange }}
      enableUserColumnPinLeft
      isLoading={list.isLoading}
      fetchNextPage={() => void list.fetchNextPage()}
      hasNextPage={Boolean(list.hasNextPage)}
      isFetchingNextPage={list.isFetchingNextPage}
      onRowClick={(crash) => router.push(companyHref(`/safety/crashes/${crash.uuid}`))}
      // A failed list says so above the grid; "no crashes" under it would be wrong.
      emptyState={
        list.isError ? (
          false
        ) : (
          <p className="py-8 text-center text-sm text-label-secondary">
            {narrowed ? "No crashes match these filters." : "No crashes yet."}
          </p>
        )
      }
      // The settings gear is a cell of the right-hand group, as on Claims.
      settingsButton="custom"
      renderToolbarLeft={() => (
        // Wraps rather than overflowing while the rail sits beside the grid.
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {tabs}
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
          {/* `query-config.quick_filters`; renders nothing when it declares none. */}
          <QueryQuickFilters
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            options={FILTER_OPTIONS}
            className="flex-wrap"
            itemClassName={toolbarQuickFilterItemClass}
          />
        </div>
      )}
      renderToolbarRight={(_table, { settingsMenu }) => (
        <>
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search crashes"
            placeholder="Driver, report, place, VIN or truck"
            className="w-60"
          />
          {/* The Claims board's 36px cell, not the group's default 44px. */}
          <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
        </>
      )}
      renderBeforeBody={
        <>
          <QueryFilterError
            isError={list.isError}
            error={list.error}
            fallback="Couldn't load the crashes"
            onRetry={() => void list.refetch()}
            isRetrying={list.isFetching}
          />
          <QueryFilterPanel
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
            options={FILTER_OPTIONS}
          />
        </>
      }
    />
  );
}
