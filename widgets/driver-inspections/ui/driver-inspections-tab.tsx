"use client";

import { useMemo, useState } from "react";

import type { DriverInspectionRow } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { getApiErrorMessage } from "@/shared/lib";
import { SearchField, toolbarIconButtonClass } from "@/shared/ui";
import { DataGridTable, type SortingState } from "@/shared/ui/data-grid-table";
import { sortingToParam, withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  type FilterRule,
} from "@/shared/ui/query-filters";

import {
  DRIVER_INSPECTIONS_EMPTY_TEXT,
  DRIVER_INSPECTIONS_SORT_FIELDS,
} from "../model/driver-inspections-format";
import {
  useDriverInspectionsQueryConfig,
  useDriverInspectionsTabInfiniteQuery,
} from "../model/use-driver-inspections-tab";
import { DriverCrashesSection } from "./driver-crashes-section";
import { getDriverInspectionsColumns } from "./driver-inspections-columns";
import { InspectionScoreCard } from "./inspection-score-card";
import { InspectionSummaryCards } from "./inspection-summary-cards";
import { InspectionViolationsPanel } from "./inspection-violations-panel";
import { NeedsAPersonSection } from "./needs-a-person-section";

export type DriverInspectionsTabProps = {
  driverUuid: string;
};

/**
 * Inspections tab of the driver detail page (spec §33,
 * `docs/guides/fleet/01-driver-inspections-matching.md`): the roadside
 * inspections matched to this driver over the last 24 months.
 *
 * Body column: the "Needs a person" cards that offer him, the five summary
 * cards, the inspections table (server paging / sort / filter / search; a row
 * opens its violations with the points math under the table), then his
 * crashes. Rail: "How the score adds up". All of it is one endpoint — the first
 * page carries the summary, later pages only rows.
 */
export function DriverInspectionsTab({ driverUuid }: DriverInspectionsTabProps) {
  const { data: queryConfig, isLoading: isConfigLoading } =
    useDriverInspectionsQueryConfig(driverUuid);
  // Local, not URL-synced — the page's query string belongs to the tab strip
  // and the entity drawers.
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [openUuid, setOpenUuid] = useState<string | null>(null);

  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const sort = sortingToParam(sorting, DRIVER_INSPECTIONS_SORT_FIELDS);

  const {
    rows,
    summary,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useDriverInspectionsTabInfiniteQuery(driverUuid, {
    filters,
    sort,
    search: debouncedSearch,
  });

  const isNarrowed = Boolean(filters || debouncedSearch.trim());

  const columns = useMemo(
    () =>
      withServerSortability(
        getDriverInspectionsColumns({
          reportHref: (row) => `/safety/inspection/${row.uuid}`,
          openUuid,
          onToggle: (row) => setOpenUuid((current) => (current === row.uuid ? null : row.uuid)),
        }),
        DRIVER_INSPECTIONS_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [openUuid, queryConfig?.sortable],
  );

  const openRow: DriverInspectionRow | undefined = openUuid
    ? rows.find((row) => row.uuid === openUuid)
    : undefined;

  // The whole tab failed before anything arrived (404 "Driver not found", a
  // 5xx): one message in place of the tab. A failed refetch with data on
  // screen falls through to the table's own error line instead.
  if (isError && !summary) {
    return (
      <div className="flex flex-1 flex-col bg-surface p-4">
        <CompactErrorFallback
          message={getApiErrorMessage(error, "Couldn't load this driver's inspections.")}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-1 overflow-y-auto bg-surface-secondary lg:grid-cols-[minmax(0,1fr)_380px] lg:overflow-hidden xl:grid-cols-[minmax(0,1fr)_412px]">
      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:overflow-y-auto">
        <ReportingBoundary name="driver-inspections-matches" variant="compact">
          <NeedsAPersonSection driverUuid={driverUuid} matches={summary?.open_matches ?? []} />
        </ReportingBoundary>

        <InspectionSummaryCards
          cards={summary?.cards ?? []}
          windowStart={summary?.window_start}
          isLoading={isLoading}
        />

        {/* No top padding: the table's titled toolbar carries the 12px. */}
        <section className="flex min-w-0 flex-col bg-surface px-3 pb-3">
          <DataGridTable
            tableId="driver-inspections"
            autoHeight
            virtualized={false}
            compactLayout
            toolbarVariant="bar"
            flushToolbar
            columns={columns}
            data={rows}
            getRowId={(row) => row.uuid}
            isLoading={isLoading || isConfigLoading}
            fetchNextPage={() => void fetchNextPage()}
            hasNextPage={Boolean(hasNextPage)}
            isFetchingNextPage={isFetchingNextPage}
            serverSorting={{ sorting, onSortingChange: setSorting }}
            onRowClick={(row) => setOpenUuid((current) => (current === row.uuid ? null : row.uuid))}
            getRowClassName={(row) => (row.uuid === openUuid ? "bg-surface-secondary" : undefined)}
            renderToolbarLeft={() => (
              <h2 className="truncate text-xl/8 font-medium text-label">Inspections</h2>
            )}
            renderToolbarRight={() =>
              queryConfig?.searchable?.length ? (
                <SearchField
                  value={search}
                  onChange={setSearch}
                  placeholder="Search inspections"
                  aria-label="Search inspections"
                  className="w-[220px]"
                />
              ) : null
            }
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
                  fallback="Couldn't load the inspections"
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
            emptyState={
              <p className="py-8 text-center text-sm text-label-tertiary">
                {isNarrowed ? "No inspections match these filters." : DRIVER_INSPECTIONS_EMPTY_TEXT}
              </p>
            }
          />
        </section>

        {openRow ? (
          <InspectionViolationsPanel
            row={openRow}
            href={`/safety/inspection/${openRow.uuid}`}
            onClose={() => setOpenUuid(null)}
          />
        ) : null}

        <DriverCrashesSection crashes={summary?.crashes ?? []} />
      </div>

      <aside className="flex flex-col gap-1 lg:min-h-0 lg:overflow-y-auto">
        <InspectionScoreCard score={summary?.score} isLoading={isLoading} />
      </aside>
    </div>
  );
}
