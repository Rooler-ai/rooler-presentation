"use client";

import React, { useCallback, useMemo, useState } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";

import { useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableSort } from "@/shared/ui/table-toolbar";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";

import { hrOnboardingApi } from "../api/requests";
import { useInfiniteOnboardingProcessesQuery } from "../hooks/use-onboarding-processes-query";
import { ONBOARDING_STATUS_OPTIONS } from "../model/status-config";
import type { OnboardingProcessListRead } from "../model/types";
import { OnboardingDashboardStrip } from "./dashboard-strip";
import { getProcessColumns } from "./processes-columns";

const ONBOARDING_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: ONBOARDING_STATUS_OPTIONS.map((s) => ({ value: s.value, label: s.label })),
};

/**
 * Onboarding processes inbox — server-driven table with dashboard summary
 * strip on top. Row click navigates to the per-process detail view.
 */
export function OnboardingProcessesTable() {
  const router = useScopedRouter();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "hr-onboarding",
    hrOnboardingApi.queryConfig,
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
  } = useInfiniteOnboardingProcessesQuery({
    filters: serverFilters,
  });

  const handleOpen = useCallback(
    (row: OnboardingProcessListRead) => {
      router.push(`/hr/boarding/onboarding/${row.uuid}`);
    },
    [router],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getProcessColumns({ onOpen: handleOpen, showCompany }),
    [handleOpen, showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <OnboardingDashboardStrip />

      <DataGridTable
        tableId="hr-onboarding-processes"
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
              fallback="Failed to load onboarding processes"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={ONBOARDING_FILTER_OPTIONS}
              open={filtersOpen}
            />
          </>
        }
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            options={ONBOARDING_FILTER_OPTIONS}
          />
        )}
        renderToolbarRight={(table: TanstackTable<OnboardingProcessListRead>) => (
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
    </div>
  );
}

export default React.memo(OnboardingProcessesTable);
