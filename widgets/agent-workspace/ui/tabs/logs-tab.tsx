"use client";

import { useCallback, useMemo, useState } from "react";

import {
  CALL_FILTER_LABELS,
  CALL_FILTER_OPTIONS,
  CALL_SORT_FIELDS,
  CallDetailDrawer,
  DEFAULT_CALLS_SORT,
  getCallColumns,
  useAssistantCallsQuery,
} from "@/features/voice-calls";
import { voiceAiAssistantCallsQueryConfig } from "@/shared/api/generated/voice-ai/voice-ai";
import { useUrlParam } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { toolbarIconButtonClass, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

const DETAIL_PARAM = "call";

export interface LogsTabProps {
  assistantUuid: string;
}

/**
 * This assistant's calls — same columns and detail dialog as the account-wide
 * Calls board, scoped via `GET /voice/assistants/{uuid}/calls`.
 */
export function LogsTab({ assistantUuid }: LogsTabProps) {
  const [detailId, setDetailId] = useUrlParam(DETAIL_PARAM);
  const closeDetail = useCallback(() => setDetailId(null), [setDetailId]);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "voice-assistant-calls",
    voiceAiAssistantCallsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const filtersParam = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);

  const { sorting, onSortingChange, sortParam } = useUrlTableSort(CALL_SORT_FIELDS);
  const effectiveSort =
    sortParam ?? (queryConfig?.sortable?.includes("created_at") ? DEFAULT_CALLS_SORT : undefined);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useAssistantCallsQuery(assistantUuid, {
    filters: filtersParam,
    sort: effectiveSort,
  });

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      withServerSortability(
        getCallColumns({ showCompany }),
        CALL_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [queryConfig?.sortable, showCompany],
  );

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      {/* autoHeight: the tab pane owns the scroll; pages chain via the viewport sentinel. */}
      <DataGridTable
        tableId="assistant-call-logs"
        autoHeight
        title="Logs"
        columns={columns}
        data={rows}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        serverSorting={{ sorting, onSortingChange }}
        // The house list-table toolbar: 9px-radius search bar + size-9 icon buttons.
        toolbarVariant="bar"
        flushToolbar
        onRowClick={(row) => setDetailId(row.id)}
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        /* Scrolled, not wrapped: this table lives in a pane narrower than the
           account-wide Calls board it borrows its toolbar from, and the quick
           filters are the one row that cannot shrink — unbounded they push the
           whole tab past the pane's right edge. */
        renderToolbarLeft={() => (
          <div className="flex min-w-0 items-center overflow-x-auto">
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={CALL_FILTER_OPTIONS}
              labels={CALL_FILTER_LABELS}
            />
          </div>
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
          /* Same reason as the quick filters: the rule builder is built for a
             full-width board, so inside this pane it gets its own scroller
             rather than widening the tab. */
          <div className="flex min-w-0 flex-col gap-2 overflow-x-auto">
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load call logs"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={CALL_FILTER_OPTIONS}
              labels={CALL_FILTER_LABELS}
              open={filtersOpen}
            />
          </div>
        }
      />

      <p className="text-xs text-label-tertiary">
        Ad-hoc single calls placed before call-type tracking shipped aren&apos;t linked to any
        assistant — they still exist in the account-wide Logs.
      </p>

      <CallDetailDrawer callId={detailId} open={Boolean(detailId)} onClose={closeDetail} />
    </div>
  );
}
