"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import type { AppFleetInsuranceSchemasNoticesNoticeRead as NoticeRead } from "@/shared/api/generated/models";
import { fleetInsuranceNoticesQueryConfig } from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import { useDebouncedValue } from "@/shared/hooks";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  ReportingBoundary,
  SearchField,
  SegmentedControl,
  toolbarIconButtonClass,
  useScopedRouter,
} from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { DetailPanelBody, ResponsiveDetailShell } from "@/shared/ui/detail-shell";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  supportsFilter,
  useQueryConfig,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";

import { useInfiniteNoticesQuery, useNoticeQuery } from "../../hooks/use-notices";
import {
  NOTICE_ACTION_LABEL,
  NOTICE_SCOPE_OPTIONS,
  NOTICE_SORT_FIELDS,
  noticeScopeFilter,
  noticesSortParam,
  type NoticeScope,
} from "../../lib/notices";
import { NOTICE_STATUS_LABEL } from "../../model/types";
import { NoticeDetailPanel } from "./notice-detail-panel";
import { getNoticeColumns } from "./notices-columns";

/** URL keys of this tab — prefixed, the Insurance page hosts other tables. */
const FILTERS_PARAM = "notices_filters";
const SORT_PARAM = "notices_sort";
const SCOPE_PARAM = "notices_scope";
/** The open notice — a link (e.g. from the "Send the insurer notice" task) can carry it. */
const NOTICE_PARAM = "notice";

const NOTICE_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: Object.entries(NOTICE_STATUS_LABEL).map(([value, label]) => ({ value, label })),
  action: Object.entries(NOTICE_ACTION_LABEL).map(([value, label]) => ({ value, label })),
  notice_case: [
    { value: "replacement", label: "Replacement" },
    { value: "additional", label: "Additional" },
  ],
};

/**
 * The Notices tab: every "add to / remove from policy" notice — the Open view
 * soonest due first unless a column (Due, Status) is sorted. Open notices (draft, sent, waiting) by default, "All" for the
 * history; the status and action quick filters narrow within it (a status
 * picked there wins over the Open scope, as the panel does on every board).
 * A row opens the notice in a side sheet with its actions.
 */
export function NoticesTable() {
  const isMobile = useIsMobile();
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const scope: NoticeScope = searchParams.get(SCOPE_PARAM) === "all" ? "all" : "open";
  const selectedUuid = searchParams.get(NOTICE_PARAM);

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "fleet-insurance-notices",
    fleetInsuranceNoticesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(FILTERS_PARAM);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(NOTICE_SORT_FIELDS, SORT_PARAM);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const filters = useMemo(() => {
    // The scope clause goes out only once query-config confirms `status $in` —
    // a fragment the backend dropped would show every notice under "Open".
    const scopeFilter = supportsFilter(queryConfig, "status", "$in")
      ? noticeScopeFilter(scope)
      : undefined;
    return mergeFiltersJson(scopeFilter, rulesToFiltersParam(rules, queryConfig));
  }, [queryConfig, rules, scope]);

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
  } = useInfiniteNoticesQuery({
    filters: filters ?? null,
    search: search || null,
    sort: noticesSortParam(sortParam, scope, queryConfig?.sortable) ?? null,
  });

  const detail = useNoticeQuery(selectedUuid);

  const columns = useMemo(
    () => withServerSortability(getNoticeColumns(), NOTICE_SORT_FIELDS, queryConfig?.sortable),
    [queryConfig?.sortable],
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load the insurer notices"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="fleet-insurance-notices"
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
          onRowClick={(row) => setParam(NOTICE_PARAM, row.uuid)}
          renderToolbarLeft={() => (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <SegmentedControl
                value={scope}
                onValueChange={(next) => setParam(SCOPE_PARAM, next === "all" ? "all" : null)}
                options={NOTICE_SCOPE_OPTIONS}
                ariaLabel="Which notices"
              />
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={NOTICE_FILTER_OPTIONS}
                include={[{ field: "status" }, { field: "action", after: "status" }]}
              />
            </div>
          )}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search notices by unit number, VIN or insurer"
              placeholder="Unit, VIN or insurer"
              className="w-[240px]"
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
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={NOTICE_FILTER_OPTIONS}
              open={filtersOpen}
            />
          }
        />
      </div>

      <ResponsiveDetailShell
        isMobile={isMobile}
        open={Boolean(selectedUuid)}
        onCloseAction={() => setParam(NOTICE_PARAM, null)}
        sheetAriaTitle="Insurer notice"
        sheetClassName="sm:!max-w-[560px] !w-full"
      >
        <ReportingBoundary name="fleet-insurance-notice-detail">
          <DetailPanelBody<NoticeRead>
            isLoading={detail.isLoading}
            isError={detail.isError}
            errorMessage="Failed to load the notice."
            detail={detail.data}
            skeletonRows={10}
            skeletonVariant={isMobile ? "drawer" : "sheet"}
            notFoundMessage="Notice not found"
            render={(notice) => (
              <NoticeDetailPanel
                notice={notice}
                onOpenNotice={(uuid) => setParam(NOTICE_PARAM, uuid)}
              />
            )}
          />
        </ReportingBoundary>
      </ResponsiveDetailShell>
    </div>
  );
}
