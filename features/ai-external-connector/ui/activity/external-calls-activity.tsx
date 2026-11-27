"use client";

import { useMemo, useState } from "react";

import type { ExternalToolCallRead } from "@/shared/api/generated/models";
import { aiExternalConnectorExternalCallsQueryConfig } from "@/shared/api/generated/ai-external-connector/ai-external-connector";
import { useDebouncedValue } from "@/shared/hooks";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { EntitySelect, ReportingBoundary, SearchField } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { ResponsiveDetailShell } from "@/shared/ui/detail-shell";
import {
  QueryFilterError,
  QueryQuickFilter,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { SettingsSection } from "@/shared/ui/settings-page";

import { useInfiniteExternalCalls } from "../../hooks/use-external-calls";
import {
  CALL_DATE_FIELD,
  CALL_OUTCOME_FIELD,
  CALL_TYPE_FIELD,
  DEFAULT_EXTERNAL_CALLS_SORT,
  EXTERNAL_CALL_SORT_FIELDS,
  EXTERNAL_CALLS_FILTER_CONFIG,
  externalCallsFiltersParam,
  personFromRules,
  withPersonRule,
} from "../../model/calls-filters";
import { ExternalCallDetailPanel } from "./external-call-detail-panel";
import { getExternalCallsColumns } from "./external-calls-columns";

/** URL keys — prefixed, the admin page hosts other state. */
const FILTERS_PARAM = "activity_filters";
const SORT_PARAM = "activity_sort";

const EMPTY_TEXT =
  "Nothing yet. Actions people take in Rooler from ChatGPT or Claude will appear here.";

/**
 * Settings › AI › External assistants — the Activity block (spec §3.4): every
 * tool call made through the ChatGPT / Claude connector in the organization,
 * newest first. Filters (Result, Type, Person, Date) and sort live in the URL;
 * the search box matches the tool name. A row opens the call in a side drawer.
 */
export function ExternalCallsActivity() {
  return (
    <SettingsSection
      id="external-assistants-activity"
      title="Activity"
      description="Every action taken in Rooler from ChatGPT or Claude, newest first. Click a row for its details."
      bodyClassName="p-3"
    >
      <ReportingBoundary name="ai-external-calls-activity">
        <ExternalCallsTable />
      </ReportingBoundary>
    </SettingsSection>
  );
}

function ExternalCallsTable() {
  const isMobile = useIsMobile();

  // Live `query-config` gates which columns may sort (a sort the server
  // rejects would 400); the filter controls run on the spec's fixed set.
  const { data: queryConfig } = useQueryConfig(
    "ai-external-calls",
    aiExternalConnectorExternalCallsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(FILTERS_PARAM);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(
    EXTERNAL_CALL_SORT_FIELDS,
    SORT_PARAM,
  );
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  // The last opened call stays mounted while the drawer animates closed.
  const [selected, setSelected] = useState<ExternalToolCallRead | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const filters = useMemo(() => externalCallsFiltersParam(rules), [rules]);
  const person = personFromRules(rules);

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
  } = useInfiniteExternalCalls({
    filters: filters ?? null,
    search: search || null,
    sort: sortParam ?? DEFAULT_EXTERNAL_CALLS_SORT,
  });

  const columns = useMemo(
    () =>
      withServerSortability(
        getExternalCallsColumns({ showTime: !isMobile }),
        EXTERNAL_CALL_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [isMobile, queryConfig?.sortable],
  );

  const narrowed = rules.length > 0 || search.length > 0;

  return (
    <>
      <div className="flex max-h-[640px] min-h-[320px] flex-col">
        <DataGridTable
          tableId="ai-external-calls"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          serverSorting={{ sorting, onSortingChange }}
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          onRowClick={(row) => {
            setSelected(row);
            setDrawerOpen(true);
          }}
          emptyState={
            <p className="px-4 py-8 text-center text-sm/5 text-label-secondary">
              {narrowed ? "No actions match these filters." : EMPTY_TEXT}
            </p>
          }
          renderToolbarLeft={() => (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <QueryQuickFilter
                config={EXTERNAL_CALLS_FILTER_CONFIG}
                field={CALL_OUTCOME_FIELD}
                rules={rules}
                onChange={setRules}
              />
              <QueryQuickFilter
                config={EXTERNAL_CALLS_FILTER_CONFIG}
                field={CALL_TYPE_FIELD}
                rules={rules}
                onChange={setRules}
              />
              <EntitySelect
                entityType="user"
                value={person}
                onChange={(uuid) => setRules(withPersonRule(rules, uuid))}
                placeholder="Person"
                allowNone
                className="h-9 w-[200px] rounded-[10px]"
              />
              <QueryQuickFilter
                config={EXTERNAL_CALLS_FILTER_CONFIG}
                field={CALL_DATE_FIELD}
                rules={rules}
                onChange={setRules}
              />
            </div>
          )}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search actions by tool name"
              placeholder="Search actions"
              className="w-[220px]"
            />
          )}
          renderBeforeBody={
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load the activity"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
          }
        />
      </div>

      <ResponsiveDetailShell
        isMobile={isMobile}
        open={drawerOpen && selected !== null}
        onCloseAction={() => setDrawerOpen(false)}
        sheetAriaTitle="Connector action"
        sheetClassName="sm:!max-w-[560px] !w-full"
      >
        <ReportingBoundary name="ai-external-call-detail">
          {selected ? <ExternalCallDetailPanel call={selected} /> : null}
        </ReportingBoundary>
      </ResponsiveDetailShell>
    </>
  );
}
