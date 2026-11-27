"use client";

import { useMemo, useState } from "react";

import type { IncidentFileListRow } from "@/shared/api/generated/models";
import { useDebouncedValue, useUrlParam } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  ButtonsGroup,
  PillTabs,
  ReportingBoundary,
  SearchField,
  companyColumn,
  toolbarIconButtonClass,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import {
  useIncidentFilesListQuery,
  useIncidentFilesQueryConfig,
} from "../../hooks/use-incident-files-list";
import {
  INCIDENT_FILES_STATES,
  INCIDENT_FILES_STATE_PARAM,
  incidentFilesEmptyText,
  incidentFilesStateFromParam,
} from "../../lib/incident-files-list";
import {
  INCIDENT_FILES_SORT_FIELDS,
  getIncidentFilesColumns,
  incidentFileHref,
} from "./incident-files-columns";

/**
 * Safety › Incident files' grid (`GET /safety/incident-files`), paged as it
 * scrolls — every crash, cargo, injury and other file of the selected
 * companies. The toolbar: Open / Closed / All (`?state=`, Open by default, as
 * the Tickets and Claims boards) and the `query-config` filter panel on the
 * left; search (file number, title, place, driver, truck, trailer, load) and
 * the settings cell on the right. Headers sort on the server; under several
 * companies a Company column names each file's; a row opens the file page.
 */
export function IncidentFilesTable() {
  const router = useScopedRouter();
  const [stateParam, setStateParam] = useUrlParam(INCIDENT_FILES_STATE_PARAM, {
    method: "replace",
  });
  const state = incidentFilesStateFromParam(stateParam);
  const { data: queryConfig, isLoading: isConfigLoading } = useIncidentFilesQueryConfig();
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(INCIDENT_FILES_SORT_FIELDS);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const list = useIncidentFilesListQuery({ state, sort: sortParam, search, filters });
  const narrowed = Boolean(search) || rules.length > 0;
  const showCompany = useShowCompanyColumn();

  const columns = useMemo(() => {
    const base = getIncidentFilesColumns();
    // After the file number: whose file it is, only when the selection spans companies.
    const all = showCompany
      ? [base[0]!, companyColumn<IncidentFileListRow>((file) => file.company), ...base.slice(1)]
      : base;
    return withServerSortability(all, INCIDENT_FILES_SORT_FIELDS, queryConfig?.sortable);
  }, [showCompany, queryConfig?.sortable]);

  return (
    <DataGridTable
      tableId="safety-incident-files"
      autoHeight
      toolbarVariant="bar"
      compactLayout
      flushToolbar
      columns={columns}
      data={list.rows}
      getRowId={(file) => file.uuid}
      serverSorting={{ sorting, onSortingChange }}
      enableUserColumnPinLeft
      isLoading={list.isLoading}
      fetchNextPage={() => void list.fetchNextPage()}
      hasNextPage={Boolean(list.hasNextPage)}
      isFetchingNextPage={list.isFetchingNextPage}
      onRowClick={(file) => router.push(incidentFileHref(file.uuid))}
      // A failed list says so above the grid; "no files" under it would be wrong.
      emptyState={
        list.isError ? (
          false
        ) : (
          <p className="py-8 text-center text-sm text-label-secondary">
            {incidentFilesEmptyText(state, narrowed)}
          </p>
        )
      }
      settingsButton="custom"
      renderToolbarLeft={() => (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <PillTabs
            ariaLabel="Incident files state"
            items={INCIDENT_FILES_STATES}
            value={state}
            onChange={(next) => setStateParam(next === "open" ? null : next)}
          />
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
        </div>
      )}
      renderToolbarRight={(_table, { settingsMenu }) => (
        <>
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search incident files"
            placeholder="File #, title, place, driver or unit"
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
            fallback="Couldn't load the incident files"
            onRetry={() => void list.refetch()}
            isRetrying={list.isFetching}
          />
          <QueryFilterPanel
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
          />
        </>
      }
    />
  );
}

/**
 * The board under the page's title header: one white panel on the secondary
 * background, as the Crashes board's table panel.
 */
export function IncidentFilesBoard() {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
      <div className="flex min-h-[420px] flex-1 flex-col bg-surface px-3 pb-3">
        <ReportingBoundary name="safety-incident-files-list">
          <IncidentFilesTable />
        </ReportingBoundary>
      </div>
    </div>
  );
}
