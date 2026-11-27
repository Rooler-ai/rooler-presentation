"use client";

import React, { useCallback, useMemo, useState } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";

import { useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableSort } from "@/shared/ui/table-toolbar";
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

import { hrFeedbackApi } from "../api/requests";
import { useInfiniteFeedbackQuery } from "../hooks/use-feedback-query";
import type { FeedbackRead } from "../model/types";
import { getFeedbackColumns } from "./feedback-columns";
import { FeedbackDetailDialog } from "./feedback-detail-dialog";
import { FeedbackSummaryStrip } from "./feedback-summary-strip";

/**
 * HR Feedback inbox — server-driven table with sticky summary strip on top.
 * Row click opens a detail dialog with Acknowledge / Delete actions; create
 * lives on mobile only (no POST endpoint exposed here).
 */
export function FeedbackTable() {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "hr-feedback",
    hrFeedbackApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const serverFilters = useMemo(
    () => rulesToFiltersParam(rules, queryConfig),
    [rules, queryConfig],
  );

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
  } = useInfiniteFeedbackQuery({
    filters: serverFilters,
  });

  const [openUuid, setOpenUuid] = useState<string | null>(null);
  const handleOpen = useCallback((row: FeedbackRead) => setOpenUuid(row.uuid), []);

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getFeedbackColumns({ onOpen: handleOpen, showCompany }),
    [handleOpen, showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <FeedbackSummaryStrip />

      <DataGridTable
        tableId="hr-feedback"
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load feedback"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        )}
        renderToolbarRight={(table: TanstackTable<FeedbackRead>) => (
          <>
            <TableSort table={table} columns={table.getAllColumns()} />
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
            />
          </>
        )}
      />

      <FeedbackDetailDialog
        uuid={openUuid}
        onOpenChange={(open) => {
          if (!open) setOpenUuid(null);
        }}
      />
    </div>
  );
}

export default React.memo(FeedbackTable);
