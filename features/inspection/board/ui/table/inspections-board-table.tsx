"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { inspectionsInspectionsQueryConfig } from "@/shared/api/generated/inspections/inspections";
import type { InspectionListItem } from "@/shared/api/generated/models";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ButtonsGroup,
  ButtonsGroupItem,
  SearchField,
  showSuccessToast,
  toolbarDropdownTriggerClass,
  toolbarIconButtonClass,
  toolbarQuickFilterItemClass,
  useScopedRouter,
} from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable, RowActionButtons } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { IconChevronDown, IconDownload01, IconEye } from "@/shared/ui/icons";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";
import { ExportCountBadge } from "@/shared/ui/table-toolbar";

import { useDownloadInspectionsCsvMutation } from "../../hooks/use-board-mutations";
import {
  useDriverUnknownCards,
  useInspectionsBoardList,
  useInspectionsResultCounts,
} from "../../hooks/use-board-queries";
import { candidateNamesByInspection } from "../../lib/attention";
import {
  buildInspectionsListParams,
  countParamsFor,
  INSPECTION_SORT_FIELDS,
  isResultFilter,
  resultFilterItems,
  SOURCE_FILTER_OPTIONS,
  type ResultFilter,
} from "../../lib/list-params";
import { LEVEL_FILTER_OPTIONS } from "../../lib/row-cells";
import { getInspectionsBoardColumns } from "./inspections-board-columns";
import { InspectionPreviewSheet } from "./inspection-preview-sheet";

const RESULT_PARAM = "result";

/** An inspection's page (company-less; the link and the router scope it). */
const inspectionPath = (inspectionUuid: string) => `/safety/inspection/${inspectionUuid}`;

/** The panel and quick filters read our words for these, not the raw enum values. */
const FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  record_source: [...SOURCE_FILTER_OPTIONS],
  inspection_level: [...LEVEL_FILTER_OPTIONS],
};

/** The result pills drive OOS; a quick filter on the same flag would contradict them. */
const QUICK_FILTER_EXCLUDE = ["out_of_service"];
const QUICK_FILTER_INCLUDE = [{ field: "record_source" }];

/**
 * Safety › Inspections, "Inspections" tab — every inspection on the shared
 * table stack, with the Claims board's toolbar: the filter toggle, the result
 * select (All results / Clean / With violations / Out of service, the API's
 * `result`, counts in the menu) and the `query-config` quick filters on the
 * left; search and one [settings | export] group (the CSV of what's on
 * screen) on the right. Column headers sort on the server. A row opens the
 * inspection record; the eye opens a preview of its violations.
 */
export function InspectionsBoardTable() {
  const router = useScopedRouter();
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const canExport = useCan(PERMISSIONS.REPORT_READ);

  const resultParam = searchParams.get(RESULT_PARAM);
  const result: ResultFilter = isResultFilter(resultParam) ? resultParam : "all";
  const setResult = useCallback(
    (next: ResultFilter) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === "all") params.delete(RESULT_PARAM);
      else params.set(RESULT_PARAM, next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "inspections",
    inspectionsInspectionsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(INSPECTION_SORT_FIELDS);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);

  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const params = useMemo(
    () => buildInspectionsListParams({ search, filters, sort: sortParam, result }),
    [search, filters, sortParam, result],
  );

  const list = useInspectionsBoardList(params);
  const counts = useInspectionsResultCounts(params);
  const { data: driverUnknownCards } = useDriverUnknownCards();
  const candidateNames = useMemo(
    () => candidateNamesByInspection(driverUnknownCards),
    [driverUnknownCards],
  );

  const rows = useMemo(
    () => list.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [list.data],
  );

  const columns = useMemo(
    () =>
      withServerSortability(
        getInspectionsBoardColumns({
          candidateNames,
          inspectionHref: inspectionPath,
          truckHref: truckPageHref,
          trailerHref: trailerPageHref,
        }),
        INSPECTION_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [candidateNames, truckPageHref, trailerPageHref, queryConfig?.sortable],
  );

  const [preview, setPreview] = useState<InspectionListItem | null>(null);

  const csv = useDownloadInspectionsCsvMutation();
  // The report endpoint sorts by its own fields — send the narrowing, not the column sort.
  const downloadCsv = () =>
    csv.mutate(countParamsFor(params, result), {
      onSuccess: ({ filename, rowCount }) =>
        showSuccessToast(
          rowCount === null ? `Downloaded ${filename}` : `Downloaded ${filename}, ${rowCount} rows`,
        ),
    });

  const narrowed = Boolean(search) || rules.length > 0 || result !== "all";
  // Narrowed, the Export wears the server total of the file (as on Claims).
  const total = list.data?.pages[0]?.meta.total;
  const exportRowCount = narrowed ? (total ?? null) : undefined;

  return (
    // The cards above share the page's height, so the grid keeps a usable floor
    // of its own and the page scrolls to it on a short screen.
    <div className="flex min-h-[560px] w-full flex-1 flex-col gap-4">
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="safety-inspections-board"
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          autoHeight
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={list.isPending}
          fetchNextPage={() => void list.fetchNextPage()}
          hasNextPage={Boolean(list.hasNextPage)}
          isFetchingNextPage={list.isFetchingNextPage}
          onRowClick={(row) => router.push(inspectionPath(row.uuid))}
          renderRowActions={(row) => (
            <RowActionButtons
              actions={[
                {
                  label: `Preview ${row.report_number ?? "this inspection"}`,
                  icon: <IconEye className="size-4" aria-hidden />,
                  onSelect: () => setPreview(row),
                },
              ]}
            />
          )}
          emptyState={
            narrowed
              ? "No inspections match these filters."
              : "No inspections in the last 24 months."
          }
          {...(canExport
            ? {
                onExportAll: downloadCsv,
                isExportDisabled: csv.isPending,
                exportRowCount,
              }
            : {})}
          // Export and the settings gear are cells of one group on the right,
          // so the grid draws neither button itself.
          exportButton="custom"
          settingsButton="custom"
          renderToolbarLeft={() => (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
              {/* The API's `result`, counts in the menu only. */}
              <Select value={result} onValueChange={(next) => setResult(next as ResultFilter)}>
                <SelectTrigger
                  aria-label="Filter by result"
                  icon={IconChevronDown}
                  className={toolbarDropdownTriggerClass}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {resultFilterItems(counts).map((option) => (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      trailing={
                        option.count === undefined ? null : (
                          <span className="ms-auto ps-3 text-label-secondary tabular-nums">
                            {option.count}
                          </span>
                        )
                      }
                    >
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={FILTER_OPTIONS}
                exclude={QUICK_FILTER_EXCLUDE}
                include={QUICK_FILTER_INCLUDE}
                className="flex-wrap"
                itemClassName={toolbarQuickFilterItemClass}
              />
            </div>
          )}
          renderToolbarRight={(_table, { exportControl, settingsMenu }) => (
            <>
              <SearchField
                value={searchInput}
                onChange={setSearchInput}
                aria-label="Search inspections"
                placeholder="Report number, place, driver, truck or code"
                className="w-60"
              />
              {/* The Claims board's 36px cells, not the group's default 44px. */}
              <ButtonsGroup className="shrink-0 [&>button]:w-9">
                {settingsMenu}
                {exportControl ? (
                  <ButtonsGroupItem
                    aria-label="Download CSV"
                    title={exportControl.title ?? "Download CSV of these inspections"}
                    disabled={exportControl.disabled}
                    onClick={exportControl.onClick}
                    className="relative"
                  >
                    <IconDownload01 aria-hidden />
                    {/* Inset: the group's `overflow-hidden` clips a corner badge. */}
                    <ExportCountBadge count={exportControl.badgeCount} placement="inset" />
                  </ButtonsGroupItem>
                ) : null}
              </ButtonsGroup>
            </>
          )}
          renderBeforeBody={
            <>
              <QueryFilterError
                isError={list.isError}
                error={list.error}
                fallback="Couldn't load the inspections"
                onRetry={() => void list.refetch()}
                isRetrying={list.isFetching}
              />
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={FILTER_OPTIONS}
                open={filtersOpen}
                onClose={() => setFiltersOpen(false)}
              />
            </>
          }
        />
      </div>

      <InspectionPreviewSheet inspection={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
