"use client";

import { useMemo, useState } from "react";

import { safetyEventsSafetyEventsQueryConfig } from "@/shared/api/generated/safety-events/safety-events";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  ButtonsGroup,
  SearchField,
  toolbarIconButtonClass,
  toolbarQuickFilterItemClass,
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
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { useSafetyEventDialog } from "../hooks/use-safety-event-dialog";
import { useCompanyTimeZone, useSafetyEventsQueue } from "../hooks/use-safety-events";
import { SafetyEventDialog } from "./safety-event-dialog";
import {
  SAFETY_EVENT_OPTIONAL_COLUMNS,
  SAFETY_EVENT_SORT_FIELDS,
  getSafetyEventColumns,
  useDefaultHiddenColumns,
} from "./safety-events-table";

const TABLE_ID = "safety-events-queue";

/**
 * Safety › Events — every telematics safety event of the company (Motive and
 * Samsara), one row per provider alert, on the standard data grid with the
 * endpoint's `query-config` filters (review status, behavior, driver, truck,
 * date, provider) and its server-side sort. Every field of a row has a column
 * (Provider, Provider status, Alerts and Outcome start hidden, in table
 * settings). The Claims board's toolbar: the filter toggle and the quick
 * filters on the left; search and the settings cell on the right. A row opens
 * the event in a dialog (`?event=`). The route draws the "Events" title header
 * above it; the column is held to the page's height, so a long list scrolls
 * inside the grid.
 */
export function SafetyEventsQueue() {
  const timeZone = useCompanyTimeZone();
  const { driverPageHref, truckPageHref } = useEntityDetailUrlOpeners();
  const { openEvent } = useSafetyEventDialog();
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(SAFETY_EVENT_SORT_FIELDS);
  useDefaultHiddenColumns(TABLE_ID, SAFETY_EVENT_OPTIONAL_COLUMNS);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "safety-events",
    safetyEventsSafetyEventsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);

  const queue = useSafetyEventsQueue({
    ...(filters ? { filters } : {}),
    ...(sortParam ? { sort: sortParam } : {}),
    ...(search ? { search } : {}),
  });

  const columns = useMemo(
    () =>
      withServerSortability(
        getSafetyEventColumns({
          timeZone,
          driverHref: driverPageHref,
          truckHref: truckPageHref,
          withDriver: true,
        }),
        SAFETY_EVENT_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [timeZone, driverPageHref, truckPageHref, queryConfig?.sortable],
  );

  return (
    // Inside the page's white panel: the line of copy, then the grid (its toolbar's own 12px inset).
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <p className="text-sm text-label-secondary">
        Harsh braking, speeding, phone use and other alerts from your ELD (Motive, Samsara). Review
        each one, coach the driver or dismiss it — only dismissed events leave the driver’s safety
        score.
      </p>

      <DataGridTable
        tableId={TABLE_ID}
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={queue.rows}
        getRowId={(row) => row.uuid}
        serverSorting={{ sorting, onSortingChange }}
        isLoading={queue.isLoading}
        fetchNextPage={() => void queue.fetchNextPage()}
        hasNextPage={Boolean(queue.hasNext)}
        isFetchingNextPage={queue.isFetchingNextPage}
        onRowClick={(row) => openEvent(row.uuid)}
        emptyState={
          <p className="py-4 text-sm text-label-secondary">
            {rules.length > 0 || search ? "No events match." : "No safety events yet."}
          </p>
        }
        // The settings gear is a cell of the right-hand group, as on Claims.
        settingsButton="custom"
        renderToolbarLeft={() => (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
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
              aria-label="Search events"
              className="w-60"
            />
            {/* The Claims board's 36px cell, not the group's default 44px. */}
            <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
          </>
        )}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={queue.isError}
              error={queue.error}
              fallback="Couldn't load the events"
              onRetry={() => void queue.refetch()}
              isRetrying={queue.isFetching}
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

      <SafetyEventDialog />
    </div>
  );
}
