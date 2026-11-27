"use client";

import React, { useMemo, useState } from "react";

import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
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
import { workOrdersLineItemsQueryConfig } from "@/shared/api/generated/work-orders/work-orders";
import { useInfiniteWorkOrderLineItemsQuery } from "../hooks/use-work-order-line-items-query";
import { LINE_ITEM_KIND_OPTIONS, WORK_ORDER_STATUS_CONFIG } from "../model/status-config";
import { getWorkOrderLineItemColumns } from "./line-item-columns";
import { toolbarIconButtonClass } from "@/shared/ui";

/** 36px square icon buttons of the design-refresh toolbar. */

const LINE_ITEM_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  line_kind: LINE_ITEM_KIND_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
  })),
  "work_order.status": WORK_ORDER_STATUS_CONFIG.map((entry) => ({
    value: entry.value,
    label: entry.label,
    dotColor: entry.color,
  })),
};

/**
 * column.id → backend sort field. Parent fields sort through their path, and
 * `work_order.driver.uuid` is deliberately absent: it spans both crew slots, so
 * it filters but cannot be ordered by.
 */
const LINE_ITEM_SORT_FIELDS: SortFieldMap = {
  taskName: "task_name",
  lineKindLabel: "line_kind",
  totalAmount: "total_amount",
  createdAt: "created_at",
  workOrderNumber: "work_order.work_order_number",
  dueDate: "work_order.due_date",
};

/** Until the query-config answers; it is the authority on what the list accepts. */
const LINE_ITEM_SORTABLE_FALLBACK = ["created_at", "total_amount", "task_name", "line_kind"];

export interface WorkOrderLineItemsTableProps {
  /** Opens the parent work order's detail (wired to navigation by the page). */
  onOpenWorkOrder: (uuid: string) => void;
  /** Wraps the toolbar (e.g. the section command bar with the page's tabs). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

/**
 * Every parts/labor line across the fleet (BAC-329) — the WO Line Items tab.
 *
 * Its own endpoint rather than a flattening of the work-orders list: filters,
 * sorting and the totals row all have to speak for the whole set, and a client
 * that only ever sees the pages it loaded cannot do that.
 */
export function WorkOrderLineItemsTable({
  onOpenWorkOrder,
  renderToolbar,
}: WorkOrderLineItemsTableProps) {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "work-order-line-items",
    workOrdersLineItemsQueryConfig,
  );

  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);

  const { sorting, onSortingChange } = useUrlTableSort(LINE_ITEM_SORT_FIELDS);
  const activeSort = sorting[0];
  const sort = activeSort
    ? `${LINE_ITEM_SORT_FIELDS[activeSort.id]}:${activeSort.desc ? "desc" : "asc"}`
    : undefined;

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
  } = useInfiniteWorkOrderLineItemsQuery({
    sort,
    filters,
  });

  const sortableFields = queryConfig?.sortable ?? LINE_ITEM_SORTABLE_FALLBACK;

  const columns = useMemo(
    () =>
      withServerSortability(
        getWorkOrderLineItemColumns({ onOpenWorkOrder }),
        LINE_ITEM_SORT_FIELDS,
        sortableFields,
      ),
    [onOpenWorkOrder, sortableFields],
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4">
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="work-order-line-items-table"
          toolbarVariant="bar"
          flushToolbar
          columns={columns}
          data={rows}
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          compactLayout
          renderToolbar={renderToolbar}
          serverSorting={{ sorting, onSortingChange }}
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={() => (
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={LINE_ITEM_FILTER_OPTIONS}
            />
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
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load work order line items"
                onRetry={() => void refetchList()}
                isRetrying={isListFetching}
              />
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={LINE_ITEM_FILTER_OPTIONS}
                open={filtersOpen}
              />
            </>
          }
        />
      </div>
    </div>
  );
}

export default React.memo(WorkOrderLineItemsTable);
