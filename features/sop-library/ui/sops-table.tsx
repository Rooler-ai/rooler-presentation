"use client";

import { useMemo, useState } from "react";

import { useDepartmentOptionsQuery } from "@/entities/department";
import {
  SOP_CATEGORY_OPTIONS,
  SOP_STATUSES,
  SOP_STATUS_DOT_COLOR,
  SOP_STATUS_LABELS,
  sopHref,
  useSopsListQuery,
  useSopsQueryConfig,
} from "@/entities/sop";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { ButtonsGroup, SearchField, toolbarIconButtonClass, useScopedRouter } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  type FilterFieldOption,
  rulesToFiltersParam,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { SOPS_SORT_FIELDS, getSopsColumns } from "./sops-columns";

const STATUS_FILTER_OPTIONS: FilterFieldOption[] = SOP_STATUSES.map((value) => ({
  value,
  label: SOP_STATUS_LABELS[value],
  dotColor: SOP_STATUS_DOT_COLOR[value],
}));

/**
 * The SOP library — every SOP the caller may read, on the standard data grid,
 * by title unless a header sorts it, paged as it scrolls. Filters and sorts
 * come from `query-config` (department, category, status, next review…);
 * search runs over the title and the department. A row opens the SOP. SOPs belong to the
 * organization's departments, not to a company: no Company column.
 */
export function SopsTable() {
  const router = useScopedRouter();
  const today = useMemo(() => new Date(), []);
  const { data: queryConfig, isLoading: isConfigLoading } = useSopsQueryConfig();
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(SOPS_SORT_FIELDS);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const list = useSopsListQuery({ sort: sortParam, search, filters });
  const narrowed = Boolean(search) || rules.length > 0;
  const { options: departments } = useDepartmentOptionsQuery();
  // The panel's words for the enum fields, as the grid writes them.
  const filterOptions = useMemo<Record<string, FilterFieldOption[]>>(
    () => ({
      category: [...SOP_CATEGORY_OPTIONS],
      status: STATUS_FILTER_OPTIONS,
      "owner_department.uuid": departments.map((d) => ({ value: d.uuid, label: d.name })),
    }),
    [departments],
  );

  const columns = useMemo(
    () => withServerSortability(getSopsColumns(today), SOPS_SORT_FIELDS, queryConfig?.sortable),
    [today, queryConfig?.sortable],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
      <div className="flex min-h-0 flex-1 flex-col bg-surface p-3">
        <DataGridTable
          tableId="sop-library"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          columns={columns}
          data={list.rows}
          getRowId={(sop) => sop.uuid}
          serverSorting={{ sorting, onSortingChange }}
          isLoading={list.isLoading}
          fetchNextPage={() => void list.fetchNextPage()}
          hasNextPage={Boolean(list.hasNextPage)}
          isFetchingNextPage={list.isFetchingNextPage}
          onRowClick={(sop) => router.push(sopHref(sop.uuid))}
          emptyState={
            list.isError ? (
              false
            ) : (
              <p className="py-8 text-center text-sm text-label-secondary">
                {narrowed
                  ? "No SOPs match these filters."
                  : "No SOPs yet. Start one with “New SOP”."}
              </p>
            )
          }
          settingsButton="custom"
          renderToolbarLeft={() => (
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
          )}
          renderToolbarRight={(_table, { settingsMenu }) => (
            <>
              <SearchField
                value={searchInput}
                onChange={setSearchInput}
                aria-label="Search SOPs"
                placeholder="Title or department"
                className="w-60"
              />
              <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
            </>
          )}
          renderBeforeBody={
            <>
              <QueryFilterError
                isError={list.isError}
                error={list.error}
                fallback="Couldn't load the SOP library"
                onRetry={() => void list.refetch()}
                isRetrying={list.isFetching}
              />
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                open={filtersOpen}
                onClose={() => setFiltersOpen(false)}
                options={filterOptions}
              />
            </>
          }
        />
      </div>
    </div>
  );
}
