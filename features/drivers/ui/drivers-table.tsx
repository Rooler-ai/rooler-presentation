"use client";

import React, { useMemo, useState } from "react";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  useQueryConfig,
  useUrlFilterRules,
  rulesToFiltersParam,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";
import { driversDriversQueryConfig } from "@/shared/api/generated/drivers/drivers";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { DRIVER_STATUS_CONFIG, EMPLOYMENT_STATUS_BADGE } from "../model/status-config";
import {
  CONTRACT_TYPE_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  TRACKING_SOURCE_OPTIONS,
} from "../lib/driver-detail-view";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Plus } from "lucide-react";
import { useDebouncedValue, useEntityDetailUrlOpeners, useUrlParam } from "@/shared/hooks";
import { useInfiniteDriversQuery, type DriversQueryParams } from "../hooks/use-drivers-query";
import {
  useCanReadDriverQualification,
  useCanTellDispatch,
  useDriversQualificationSummary,
} from "../hooks/use-drivers-qualification";
import {
  bannerDriverOf,
  canTellDispatchAbout,
  groupOptions,
  parseDriversGroup,
  parseQualificationSort,
  withoutGroupField,
} from "../lib/qualification";
import { isDriverRowId, type DriverRow } from "../model/driver";
import {
  DRIVERS_QUALIFICATION_SORTS,
  DRIVERS_QUALIFICATION_SORT_LABEL,
  type DriversQualificationSort,
} from "../model/qualification";
import { getColumns } from "./columns";
import { CantDriveBanner } from "./qualification/cant-drive-banner";
import { DriversSummaryCards } from "./qualification/drivers-summary-cards";
import {
  TellDispatchDialog,
  type TellDispatchDialogProps,
} from "./qualification/tell-dispatch-dialog";
import { buildDriversExportQuery } from "../lib/export-query";
import type { ExportQuery } from "@/shared/api/generated/models";
import { DataGridTable, RowActionButtons } from "@shared/ui/data-grid-table";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  ReportingBoundary,
  ScopedLink,
  SearchField,
  toolbarDropdownTriggerClass,
  toolbarIconButtonClass,
  toolbarQuickFilterItemClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconChevronDown, IconSend01 } from "@/shared/ui/icons";
import { useScopeKey } from "@/shared/tenancy";
import { useDriversRealtime } from "../realtime/use-drivers-realtime";

/**
 * column.id → backend sort field; пересекается с `query-config.sortable`.
 *
 * `withServerSortability` включает сортировку только для тех колонок, чьё поле
 * реально пришло в `query-config.sortable`, — поэтому лишняя запись здесь
 * безопасна: она просто останется невостребованной. Всё, чего здесь нет, не
 * сортируется: `phone` и `dateOfBirth` (живут на `user`, в `sortable` их нет)
 * и колонки без единого бэкенд-поля (`coDriverName`, `tags`, `warnings`,
 * `home`, рейс).
 *
 * С `include=qualification` бэкенд принимает те же поля плюс `qualification.*`
 * (BAC-520). Четыре ячейки квалификации сортируются по сроку (`due_days`),
 * поэтому поле висит на колонке с датой, а не на колонке со статусом: одно
 * поле — одна колонка, иначе стрелка в заголовке не знает, где стоять.
 */
const DRIVER_SORT_FIELDS: SortFieldMap = {
  fullName: "full_name",
  email: "user.email",
  truckNumber: "current_truck.truck_number",
  trailerNumber: "current_trailer.trailer_number",
  dispatcherName: "current_dispatcher.first_name",
  paymentAllocation: "payment_allocation",
  employmentStatus: "employment_status",
  driverStatus: "driver_status",
  contractType: "driver_contract_type",
  licenseExpiresOn: "license_expires_on",
  medCardExpiresOn: "med_card_expires_on",
  rating: "rating",
  isPrimary: "is_primary",
  localDriver: "local_driver",
  trackingSource: "tracking_source",
  gender: "gender",
  maritalStatus: "marital_status",
  createdAt: "created_at",
  updatedAt: "updated_at",
  qualification_type: "qualification.type",
  qualification_can_drive: "qualification.can_drive",
  qualification_cdl_due: "qualification.cdl",
  qualification_medical_card_due: "qualification.medical_card",
  qualification_annual_mvr_due: "qualification.annual_mvr",
  qualification_clearinghouse_due: "qualification.clearinghouse",
  qualification_safety_score: "qualification.score",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
};

/**
 * Quick filters the board adds to the backend's list: the organization's
 * unassigned pool (`in_pool`; pool rows are listed under every selection).
 * Renders only once query-config advertises the field.
 */
const DRIVER_QUICK_FILTER_INCLUDE = [{ field: "in_pool" }];
const DRIVER_QUICK_FILTER_LABELS = { in_pool: "Unassigned pool" };
/**
 * Truck and Dispatcher leave the quick row (the backend lists them in
 * `quick_filters`): on the HR board people are looked up by status. Dispatcher
 * is one control over two linked fields — the person or their team — so both
 * go, or the remaining one would draw it alone. All three stay in the filter panel.
 */
const DRIVER_QUICK_FILTER_EXCLUDE = [
  "current_truck.uuid",
  "current_dispatcher.uuid",
  "managing_team.uuid",
];

/**
 * Подписи для enum-полей панели фильтров. Статусы несут те же цветные точки,
 * что бейджи в таблице; остальные — только подпись, но ту же, что в колонке,
 * иначе фильтр и колонка называют одно значение по-разному.
 */
const DRIVER_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  employment_status: Object.entries(EMPLOYMENT_STATUS_BADGE).map(([value, cfg]) => ({
    value,
    label: cfg.label,
    dotColor: cfg.dotColor,
  })),
  driver_status: DRIVER_STATUS_CONFIG.map((s) => ({
    value: s.value,
    label: s.label,
    dotColor: s.color,
  })),
  driver_contract_type: CONTRACT_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  tracking_source: TRACKING_SOURCE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  gender: GENDER_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  marital_status: MARITAL_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
};

export type DriversTableProps = {
  /** Where the "Add driver" CTA goes — the create wizard's route. */
  newDriverHref: string;
  /**
   * Export the checked drivers — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (panel filters, sort) so
   * the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
  /** The inline action of a pool row (the page's Assign), beside its Unassigned pill. */
  renderPoolAction?: (row: DriverRow) => React.ReactNode;
};

type TellDispatchTarget = Pick<
  TellDispatchDialogProps,
  "drivers" | "initialSelected" | "allowedReasonKeys"
>;

const QUALIFICATION_CONFIG_FETCHER = () => driversDriversQueryConfig({ include: "qualification" });
const PLAIN_CONFIG_FETCHER = () => driversDriversQueryConfig();

export function DriversTable({
  newDriverHref,
  onExport,
  onExportAll,
  isExportDisabled,
  renderPoolAction,
}: DriversTableProps) {
  const scopeKey = useScopeKey();
  const canCreateDriver = useCan(PERMISSIONS.DRIVER_CREATE);
  const showCompany = useShowCompanyColumn();
  /* `include=qualification` needs compliance:read too — without it the board
     stays the plain drivers list (its sorts, its config), as before §30. */
  const withQualification = useCanReadDriverQualification();
  const canTellDispatch = useCanTellDispatch();

  // ── WebSocket Realtime ────────────────────────────────────────────────────
  useDriversRealtime(scopeKey);

  // ── URL handlers ──────────────────────────────────────────────────────────
  const { driverPageHref, truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();

  // ── Server-side filters (driven by query-config, synced to URL) ─────────────
  const { data: rawQueryConfig, isLoading: isConfigLoading } = useQueryConfig(
    withQualification ? "drivers-qualification" : "drivers",
    withQualification ? QUALIFICATION_CONFIG_FETCHER : PLAIN_CONFIG_FETCHER,
  );
  // `group` is its own query parameter, drawn as the Show select — not a `filters` path.
  const queryConfig = useMemo(
    () => (withQualification ? withoutGroupField(rawQueryConfig) : rawQueryConfig),
    [withQualification, rawQueryConfig],
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(DRIVER_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // ── Text search — debounced before it hits the server (name or truck number) ──
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  // ── Qualification: Show (group), sort, summary (guide 15) ─────────────────
  const [groupRaw, setGroupRaw] = useUrlParam("group", { method: "replace" });
  /* `?sort=` holds either a ready order (`name`, `score`; none = `attention`)
     or a column sort (`field:dir`, written by `useUrlTableSort`) — one param, so
     picking one replaces the other. */
  const [sortRaw, setSortRaw] = useUrlParam("sort", { method: "replace" });
  const group = parseDriversGroup(groupRaw);
  const order = parseQualificationSort(sortRaw);
  const summary = useDriversQualificationSummary({ enabled: withQualification });
  const [tellDispatch, setTellDispatch] = useState<TellDispatchTarget | null>(null);

  /* With `include` the sort is a ready order (attention / name / score — the
     Sort select) or a column sort; a clicked header wins. */
  const qualificationSort = sortParam ?? order;
  const listParams = useMemo<DriversQueryParams>(
    () =>
      withQualification
        ? {
            include: "qualification",
            group,
            sort: qualificationSort,
            filters,
            search: search || undefined,
          }
        : { filters, sort: sortParam, search: search || undefined },
    [withQualification, group, qualificationSort, filters, sortParam, search],
  );

  // ── Data queries ──────────────────────────────────────────────────────────
  const {
    rows,
    total,
    data: listData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteDriversQuery(listParams);

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the drivers on screen — in qualification mode with the
     Show select and the sort (ready order or column) as `params` (`buildDriversExportQuery`).
     Once the user narrows the board (panel filters) the Export button and
     dialog say how many rows the file will hold — the server total, `null`
     while it loads. */
  const exportQuery = useMemo<ExportQuery>(
    () =>
      buildDriversExportQuery({
        filters,
        search,
        sortParam,
        qualification: withQualification ? { group, sort: qualificationSort } : null,
      }),
    [filters, search, sortParam, withQualification, group, qualificationSort],
  );
  const isNarrowedByUser = rules.length > 0 || Boolean(search);
  const exportRowCount = isNarrowedByUser ? (listData ? total : null) : undefined;

  // ── Columns ───────────────────────────────────────────────────────────────
  const canUpdateDriver = useCan(PERMISSIONS.DRIVER_UPDATE);
  const columns = useMemo(
    () =>
      withServerSortability(
        getColumns({
          showHeaderIcons: false,
          canUpdate: canUpdateDriver,
          driverHref: driverPageHref,
          truckHref: truckPageHref,
          trailerHref: trailerPageHref,
          showCompany,
          renderPoolAction,
          qualification: withQualification,
        }),
        DRIVER_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [
      canUpdateDriver,
      driverPageHref,
      truckPageHref,
      trailerPageHref,
      showCompany,
      renderPoolAction,
      queryConfig?.sortable,
      withQualification,
    ],
  );

  const banner = summary.data?.banner;
  const openBannerDispatch = () => {
    if (!banner) return;
    setTellDispatch({
      drivers: banner.drivers ?? [],
      initialSelected: banner.driver_uuids,
      allowedReasonKeys: banner.reason_keys,
    });
  };

  /* "Tell dispatch" about one row: a driver blocked now or from tomorrow. */
  const renderRowActions =
    withQualification && canTellDispatch
      ? (row: DriverRow) =>
          row.rowKind === "driver" && canTellDispatchAbout(row.qualification) ? (
            <RowActionButtons
              actions={[
                {
                  label: "Tell dispatch",
                  icon: <IconSend01 className="size-4" aria-hidden />,
                  onSelect: () =>
                    setTellDispatch({
                      drivers: [bannerDriverOf(row.id, row.fullName, row.qualification)],
                    }),
                },
              ]}
            />
          ) : null
      : undefined;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {withQualification ? (
        <ReportingBoundary
          name="drivers-qualification-summary"
          variant="compact"
          fallbackClassName="h-[106px]"
        >
          {/* A failed summary (reported by the interceptor) leaves the strip out. */}
          {summary.isError ? null : (
            <div className="flex flex-col gap-3 pt-4">
              {banner && summary.data ? (
                <CantDriveBanner
                  banner={banner}
                  dispatchNotice={summary.data.dispatch_notice}
                  canTellDispatch={canTellDispatch}
                  onTellDispatch={openBannerDispatch}
                  onShowThem={group === "attention" ? undefined : () => setGroupRaw("attention")}
                />
              ) : null}
              <DriversSummaryCards summary={summary.data} />
            </div>
          )}
        </ReportingBoundary>
      ) : null}
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load drivers"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />
      <DataGridTable
        tableId="drivers-table-main"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        // Figma 1153:76138 puts the whole cluster on the right: the icon
        // buttons, then the CTA past the table-settings gear.
        columns={columns}
        data={rows}
        serverSorting={{ sorting, onSortingChange }}
        renderRowActions={renderRowActions}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        /* `query-config.quick_filters` — the dimensions the backend says this
           board is filtered by most. Same URL-synced rules as the panel. */
        renderToolbarLeft={() => (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {withQualification ? (
              <>
                {/* Show: the group as a dropdown filter, its counts in the menu. */}
                <Select
                  value={group}
                  onValueChange={(next) => setGroupRaw(next === "all" ? null : next)}
                >
                  <SelectTrigger
                    aria-label="Show"
                    icon={IconChevronDown}
                    className={toolbarDropdownTriggerClass}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {groupOptions(summary.data?.filter_counts).map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        trailing={
                          option.count === null ? null : (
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
                {/* A column sort leaves the select empty: none of its orders applies. */}
                <Select
                  value={sortParam ? "" : order}
                  onValueChange={(next) =>
                    setSortRaw(next === "attention" ? null : (next as DriversQualificationSort))
                  }
                >
                  <SelectTrigger
                    aria-label="Sort"
                    icon={IconChevronDown}
                    className={toolbarDropdownTriggerClass}
                  >
                    <SelectValue placeholder="Sorted by column" />
                  </SelectTrigger>
                  <SelectContent>
                    {DRIVERS_QUALIFICATION_SORTS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {DRIVERS_QUALIFICATION_SORT_LABEL[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            ) : null}
            {isConfigLoading ? (
              // Where the quick filters land once query-config answers, so the
              // toolbar doesn't jump (the board ships two: driver status, pool).
              <>
                <Skeleton className="h-9 w-[130px] rounded-[10px]" />
                <Skeleton className="h-9 w-[130px] rounded-[10px]" />
              </>
            ) : (
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={DRIVER_FILTER_OPTIONS}
                exclude={DRIVER_QUICK_FILTER_EXCLUDE}
                include={DRIVER_QUICK_FILTER_INCLUDE}
                labels={DRIVER_QUICK_FILTER_LABELS}
                className="flex-wrap"
                itemClassName={toolbarQuickFilterItemClass}
              />
            )}
          </div>
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search drivers"
            placeholder="Search name or truck"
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
            options={DRIVER_FILTER_OPTIONS}
            open={filtersOpen}
          />
        }
        enableSelection
        // Rows are keyed by uuid (`DriverRow.id`), so a selection survives a
        // filter change and the ids the grid hands back are the uuids.
        onExport={
          onExport
            ? (selected, exportFilters, selectedRowIds) =>
                // Onboarding hiring cases aren't drivers: the export is drivers only.
                onExport(
                  (selectedRowIds ?? selected.map((row) => row.id)).filter(isDriverRowId),
                  exportFilters,
                )
            : undefined
        }
        onExportAll={onExportAll}
        isExportDisabled={isExportDisabled}
        exportQuery={exportQuery}
        exportRowCount={exportRowCount}
        exportSelectionViaToolbar
        renderToolbarAfterSettings={
          canCreateDriver ? (
            <Button asChild className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none">
              <ScopedLink href={newDriverHref}>
                <Plus className="mr-1.5 size-4" />
                Add driver
              </ScopedLink>
            </Button>
          ) : null
        }
      />
      {tellDispatch ? (
        <TellDispatchDialog
          open
          onOpenChange={(open) => {
            if (!open) setTellDispatch(null);
          }}
          {...tellDispatch}
        />
      ) : null}
    </div>
  );
}

export default React.memo(DriversTable);
