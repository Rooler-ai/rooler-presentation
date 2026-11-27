"use client";

import { useMemo, useState } from "react";

import { DataGridTable } from "@/shared/ui";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { useInvoicesQuery } from "../hooks/use-billing-queries";
import { getInvoiceColumns } from "./invoices-columns";

/** The organization's invoice history — selection-independent, like the rest of Billing. */
export const InvoicesTable = () => {
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(false);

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
    queryConfig,
    isConfigLoading,
  } = useInvoicesQuery(rules);
  const columns = useMemo(() => getInvoiceColumns(), []);

  return (
    <DataGridTable
      tableId="billing-invoices"
      autoHeight
      emptyState="No invoices yet."
      columns={columns}
      data={rows}
      getRowId={(row) => row.uuid}
      isLoading={isLoading}
      fetchNextPage={fetchNextPage}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      toolbarVariant="bar"
      flushToolbar
      actions={<h3 className="text-lg leading-6 font-semibold text-label">Invoices</h3>}
      showToolbarSort
      /* The left cluster now holds `query-config.quick_filters`, and
         `renderLeft` replaces the toolbar's start-aligned Sort. Moving Sort to
         the right cluster keeps both controls. */
      toolbarSortAlign="end"
      /* `query-config.quick_filters` — the dimensions the backend ranks first
         for this entity. Renders nothing when it declares none. */
      renderToolbarLeft={() => (
        <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
      )}
      renderToolbarEnd={
        <QueryFilterButton
          config={queryConfig}
          isLoading={isConfigLoading}
          activeCount={activeFieldCount(rules)}
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
        />
      }
      renderBeforeBody={
        <>
          <QueryFilterError
            isError={isListError}
            error={listError}
            fallback="Failed to load this list"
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
    />
  );
};
