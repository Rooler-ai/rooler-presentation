"use client";

import React, { useCallback, useMemo, useState } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";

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

import { hrOffboardingApi } from "../api/requests";
import { useInfiniteOffboardingProcessesQuery } from "../hooks/use-offboarding-processes-query";
import { REHIRE_ELIGIBILITY_OPTIONS, SEPARATION_KIND_OPTIONS } from "../model/separation";
import { OFFBOARDING_STATUS_OPTIONS } from "../model/status-config";
import type { OffboardingProcessListRead } from "../model/types";
import { OffboardingDashboardStrip } from "./dashboard-strip";
import { getProcessColumns } from "./processes-columns";

const OFFBOARDING_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: OFFBOARDING_STATUS_OPTIONS.map((s) => ({ value: s.value, label: s.label })),
  separation_kind: SEPARATION_KIND_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  rehire_eligibility: REHIRE_ELIGIBILITY_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
};

/** column.id → backend sort field; intersected with `query-config.sortable`. */
const OFFBOARDING_SORT_FIELDS: SortFieldMap = {
  status: "status",
  effective_on: "effective_on",
  contract_ended_at: "contract_ended_at",
  separation_kind: "separation_kind",
  rehire_eligibility: "rehire_eligibility",
  progress: "completion_percentage",
  started_at: "started_at",
  completed_at: "completed_at",
};

/**
 * Offboarding processes inbox — server-driven table with dashboard summary
 * strip on top. Row click navigates to the per-process detail view.
 */
export function OffboardingProcessesTable() {
  const router = useScopedRouter();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "hr-offboarding",
    hrOffboardingApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const serverFilters = useMemo(
    () => rulesToFiltersParam(rules, queryConfig),
    [rules, queryConfig],
  );

  const { sorting, onSortingChange, sortParam } = useUrlTableSort(OFFBOARDING_SORT_FIELDS);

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
  } = useInfiniteOffboardingProcessesQuery({
    filters: serverFilters,
    sort: sortParam,
  });

  const handleOpen = useCallback(
    (row: OffboardingProcessListRead) => {
      router.push(`/hr/boarding/offboarding/${row.uuid}`);
    },
    [router],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      withServerSortability(
        getProcessColumns({ onOpen: handleOpen, showCompany }),
        OFFBOARDING_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [handleOpen, showCompany, queryConfig?.sortable],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <OffboardingDashboardStrip />

      <DataGridTable
        tableId="hr-offboarding-processes"
        autoHeight
        columns={columns}
        serverSorting={{ sorting, onSortingChange }}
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
              fallback="Failed to load offboarding processes"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={OFFBOARDING_FILTER_OPTIONS}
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
            options={OFFBOARDING_FILTER_OPTIONS}
          />
        )}
        renderToolbarRight={(table: TanstackTable<OffboardingProcessListRead>) => (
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

export default React.memo(OffboardingProcessesTable);
