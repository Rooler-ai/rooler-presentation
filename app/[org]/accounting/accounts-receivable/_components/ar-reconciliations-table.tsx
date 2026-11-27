"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import {
  getArReconciliationColumns,
  useInfiniteArReconciliationsQuery,
} from "@/features/accounting/ar";
import { useDebouncedValue } from "@/shared/hooks";
import { buildFromParam } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopedHref } from "@/shared/tenancy";
import { SearchField, useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { accountingArReconciliationReconciliationQueryConfig } from "@/shared/api/generated/accounting-—-ar-reconciliation/accounting-—-ar-reconciliation";

import { ArQueryErrorAlert } from "./ar-query-error-alert";

/**
 * The filter panel writes its rules here rather than to the page-wide `filters`, which
 * the Invoices tab reads — a run rule handed to the invoices endpoint means nothing there.
 */
const AR_RECONCILIATION_FILTERS_PARAM = "reconciliation_filters";

/** Reconciliation — every run, drafts and posted, newest first. */
export function ArReconciliationsTable() {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const scopedHref = useScopedHref();
  // Creating a run needs the same permission the backend checks on `POST /reconciliations`.
  const canCreate = useCan(PERMISSIONS.AR_BATCH_UPDATE);

  // `?from=` carries this exact list URL (tab + filters) so the back arrow of a run
  // page — or of "New reconciliation" — returns here rather than to the default tab.
  const getReconciliationsHref = useCallback(
    (segment: string) => {
      const from = buildFromParam(pathname, searchParams.toString());
      const href = `/accounting/accounts-receivable/reconciliations/${segment}`;
      return scopedHref(from ? `${href}?from=${encodeURIComponent(from)}` : href);
    },
    [scopedHref, pathname, searchParams],
  );

  // Server-side search across the run model's searchable fields — debounced,
  // so a keystroke isn't a request.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ar-reconciliations",
    accountingArReconciliationReconciliationQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(AR_RECONCILIATION_FILTERS_PARAM);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    rows,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteArReconciliationsQuery({
    filters,
    search: search || undefined,
    sort: "created_at:desc",
    limit: 50,
  });

  // The Company column joins only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getArReconciliationColumns({ getRunHref: getReconciliationsHref, showCompany }),
    [getReconciliationsHref, showCompany],
  );

  if (isError) {
    return (
      <ArQueryErrorAlert
        error={error}
        isFetching={isFetching}
        fallbackMessage="Failed to load reconciliations"
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <DataGridTable
      tableId="ar-reconciliations-table"
      columns={columns}
      data={rows}
      getRowId={(row) => row.uuid}
      isLoading={isLoading}
      fetchNextPage={() => void fetchNextPage()}
      hasNextPage={Boolean(hasNextPage)}
      isFetchingNextPage={isFetchingNextPage}
      renderToolbarLeft={() => <p className="text-lg font-semibold text-label">Reconciliation</p>}
      renderToolbarRight={() => (
        <SearchField
          value={searchInput}
          onChange={setSearchInput}
          aria-label="Search reconciliations"
          className="w-[220px]"
        />
      )}
      /* The toolbar reads search → filters → settings → "New reconciliation"
           (Figma 4591:63996), so the CTA trails the gear. */
      renderToolbarAfterSettings={
        canCreate ? (
          <Button
            className="h-9 gap-1.5 rounded-[10px]"
            onClick={() => router.push(getReconciliationsHref("new"))}
          >
            <IconPlus className="size-4" aria-hidden="true" />
            New reconciliation
          </Button>
        ) : null
      }
      renderToolbarEnd={
        <QueryFilterButton
          config={queryConfig}
          isLoading={isConfigLoading}
          activeCount={activeFieldCount(rules)}
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          className="size-9 shadow-none"
        />
      }
      renderBeforeBody={
        <QueryFilterPanel
          config={queryConfig}
          rules={rules}
          onChange={setRules}
          open={filtersOpen}
        />
      }
      toolbarVariant="bar"
      compactLayout
      // A handful of runs takes only the rows' height instead of stretching to the page foot.
      autoHeight
    />
  );
}
