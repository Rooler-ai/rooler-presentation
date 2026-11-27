"use client";

import React, { useCallback, useMemo, useState } from "react";
import { Phone } from "lucide-react";

import { voiceAiCallsQueryConfig } from "@/shared/api/generated/voice-ai/voice-ai";
import { useUrlParam } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { toolbarIconButtonClass, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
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

import { useCallsQuery } from "../hooks/use-calls-query";
import {
  CALL_FILTER_LABELS,
  CALL_FILTER_OPTIONS,
  CALL_SORT_FIELDS,
  DEFAULT_CALLS_SORT,
} from "../model/call-filters";
import { getCallColumns } from "./columns";
import { TriggerCallPanel } from "./trigger-call-panel";
import { CallDetailDrawer } from "./detail/call-detail-drawer";

const DETAIL_PARAM = "call";

export interface CallsBoardProps {
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /**
   * Scope the board to one batch's child calls. The batch page hosts it inside
   * its own titled card (Figma 3388:76291), so the toolbar goes entirely —
   * no "New call" (a batch places its own calls), no filters — and the table
   * id is namespaced so column prefs don't collide with Logs.
   */
  batchUuid?: string;
}

/**
 * Account-wide calls (`GET /voice/calls`, unified envelope): the same
 * columns, filter vocabulary and detail dialog as an assistant's Logs tab,
 * unscoped. Filters and sort live in the URL (`?filters=` / `?sort=`), so a
 * detail page can deep-link a slice (`owner_type` + `owner_uuid`) and `?call=`
 * opens one call's dialog.
 */
export function CallsBoard({ renderToolbar, batchUuid }: CallsBoardProps = {}) {
  const [triggerOpen, setTriggerOpen] = useState(false);

  const [detailId, setDetailId] = useUrlParam(DETAIL_PARAM);
  const openDetail = setDetailId;
  const closeDetail = useCallback(() => setDetailId(null), [setDetailId]);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "voice-calls",
    voiceAiCallsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const filtersParam = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);

  const { sorting, onSortingChange, sortParam } = useUrlTableSort(CALL_SORT_FIELDS);
  const effectiveSort =
    sortParam ?? (queryConfig?.sortable?.includes("created_at") ? DEFAULT_CALLS_SORT : undefined);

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
  } = useCallsQuery({
    filters: filtersParam,
    sort: effectiveSort,
    batchUuid,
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
    <div className={cn("flex min-h-0 w-full flex-1 flex-col", !batchUuid && "gap-3")}>
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId={batchUuid ? "voice-batch-calls" : "voice-calls"}
          columns={columns}
          data={rows}
          isLoading={isLoading}
          title="Calls"
          toolbarVariant="bar"
          flushToolbar
          onRowClick={(row) => openDetail(row.id)}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          serverSorting={{ sorting, onSortingChange }}
          renderToolbar={batchUuid ? () => null : renderToolbar}
          compactLayout={Boolean(batchUuid)}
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
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={() => (
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={CALL_FILTER_OPTIONS}
              labels={CALL_FILTER_LABELS}
            />
          )}
          renderBeforeBody={
            <>
              <QueryFilterError
                isError={isError}
                error={error}
                fallback="Failed to load calls"
                onRetry={() => void refetch()}
                isRetrying={isFetching}
              />
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={CALL_FILTER_OPTIONS}
                labels={CALL_FILTER_LABELS}
                open={filtersOpen}
              />
            </>
          }
          // A batch's calls are placed by the batch itself — no ad-hoc "New call" there.
          renderToolbarRight={
            batchUuid
              ? undefined
              : () => (
                  <Can permission={PERMISSIONS.VOICE_CALL}>
                    <Button
                      className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                      onClick={() => setTriggerOpen(true)}
                    >
                      <Phone className="mr-2 h-4 w-4" />
                      <span className="hidden sm:inline">New call</span>
                      <span className="sm:hidden">New</span>
                    </Button>
                  </Can>
                )
          }
        />
      </div>

      <TriggerCallPanel
        isOpen={triggerOpen}
        onClose={() => setTriggerOpen(false)}
        onTriggered={() => setTriggerOpen(false)}
      />
      <CallDetailDrawer callId={detailId} open={Boolean(detailId)} onClose={closeDetail} />
    </div>
  );
}

export default React.memo(CallsBoard);
