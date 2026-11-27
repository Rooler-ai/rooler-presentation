"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import type { ExportQuery } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { Button } from "@/shared/ui/components/button";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  ConfirmDialog,
  SearchField,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  ScopedLink,
  useShowCompanyColumn,
} from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilter,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  supportsFilter,
  useQueryConfig,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";
import { workOrdersWorkOrdersQueryConfig } from "@/shared/api/generated/work-orders/work-orders";
import { toIsoDate } from "@/shared/lib/format";
import { useInfiniteWorkOrdersQuery } from "../hooks/use-work-orders-query";
import {
  useDeleteWorkOrderMutation,
  useUpdateWorkOrderMutation,
} from "../hooks/use-work-order-mutations";
import { useWorkOrdersAccountingSync } from "../hooks/use-work-orders-accounting-sync";
import {
  WORK_ORDER_PAYMENT_STATUS_CONFIG,
  WORK_ORDER_PRIORITY_CONFIG,
  WORK_ORDER_STATUS_CONFIG,
} from "../model/status-config";
import { WorkOrdersSummaryBar } from "./work-orders-summary-bar";
import { workOrderTabClauses, type WorkOrderTabValue } from "../model/tabs";
import type { WorkOrderRow } from "../model/work-order-row";
import type { WorkOrderUpdate } from "../model/types";
import { getWorkOrderColumns } from "./columns";

/** Status in the filter reads as it does in the table — label + dot. */
const toFilterOptions = (config: readonly { value: string; label: string; color: string }[]) =>
  config.map((entry) => ({ value: entry.value, label: entry.label, dotColor: entry.color }));

const WORK_ORDER_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: toFilterOptions(WORK_ORDER_STATUS_CONFIG),
  // Offered only once the query-config declares the field — the panel lists
  // what the endpoint says it can filter, these are just its labels and dots.
  priority: toFilterOptions(WORK_ORDER_PRIORITY_CONFIG),
  payment_status: toFilterOptions(WORK_ORDER_PAYMENT_STATUS_CONFIG),
};

/** column.id → backend sort field. Scalars on the model; relations are not here. */
const WO_SORT_FIELDS: SortFieldMap = {
  workOrderNumber: "work_order_number",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
  typeLabel: "work_order_type",
  status: "status",
  priority: "priority",
  paymentStatus: "payment_status",
  filesCount: "files_count",
  location: "location",
  odometer: "odometer",
  invoiceId: "invoice_id",
  referenceNumber: "reference_number",
  paymentMethod: "payment_type",
  totalParts: "total_parts",
  totalLabor: "total_labor",
  subtotal: "subtotal",
  taxAmount: "tax_amount",
  feeAmount: "fee_amount",
  totalCost: "total_cost",
  scheduledOn: "scheduled_on",
  dueDate: "due_date",
  completedAt: "completed_at",
  checkedInAt: "checked_in_at",
  checkedOutAt: "checked_out_at",
  isApproved: "is_approved",
  approvedAt: "approved_at",
  createdAt: "created_at",
  updatedAt: "updated_at",
};

/**
 * The four the list has always sorted by. Used only until the query-config
 * answers — it is the authority on what the endpoint actually accepts, and
 * asking it to sort by a field it doesn't declare is a 422, not a no-op.
 */
const WO_SORTABLE_FALLBACK = [
  "work_order_number",
  "work_order_type",
  "status",
  "total_cost",
  "scheduled_on",
  "due_date",
  "is_approved",
];

/**
 * Querykit path for the WO → driver relation (BAC-297 renamed it from
 * `primary_driver`). Whether the backend declares it filterable is only knowable
 * from the runtime query-config, so scoped mode checks before it filters —
 * cheap insurance against silently listing every work order as one driver's.
 */
const WO_DRIVER_FILTER_FIELD = "driver.uuid";
const WO_TRUCK_FILTER_FIELD = "truck.uuid";
const WO_TRAILER_FILTER_FIELD = "trailer.uuid";
const WO_VENDOR_FILTER_FIELD = "vendor.uuid";

/**
 * The toolbar's quick filters, beside the filter button on the left. Named
 * here rather than read from `query-config.quick_filters`: the backend's
 * ranking leads with status and due date, which the tabs above the table
 * already write, and it leaves the trailer out.
 */
const WO_QUICK_FILTER_FIELDS = [
  WO_TRUCK_FILTER_FIELD,
  WO_TRAILER_FILTER_FIELD,
  WO_DRIVER_FILTER_FIELD,
];

export interface WorkOrdersTableProps {
  /** Open a work order's detail (wired to navigation by the page). */
  onOpenWorkOrder: (uuid: string) => void;
  /**
   * Where the "Add work order" CTA goes — the create page's route. Without it
   * the toolbar draws no CTA, which is what an embedded host wants anyway.
   */
  newWorkOrderHref?: string;
  /** Wraps the toolbar (e.g. section command bar with tabs). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /**
   * Which lifecycle tab the page is on — `all` (or omitted) lists everything,
   * the others pin their clauses on top of the toolbar's filters.
   */
  tab?: WorkOrderTabValue;
  /** Scope to one driver's work orders (the driver detail page's Fleet tab). */
  driverUuid?: string;
  /** Scope to one truck's work orders (the truck detail page's Maintenance tab). */
  truckUuid?: string;
  /** Scope to one trailer's work orders (the trailer detail page's Maintenance tab). */
  trailerUuid?: string;
  /** Scope to one vendor's work orders (the vendor detail page's Work orders tab). */
  vendorUuid?: string;
  /**
   * Drop the toolbar — sort and the New-work-order CTA — leaving a bare
   * table, for hosts that embed the list as one section among several.
   */
  hideToolbar?: boolean;
  /**
   * Size the grid to its rows instead of filling the host's height. It still
   * shrinks and scrolls once the rows exceed a height the host caps.
   */
  autoHeight?: boolean;
  /** Search box in the toolbar's right cluster, sent as `search` (debounced). */
  searchable?: boolean;
  /**
   * Drop the Truck / Trailer / Driver quick filters. The filter button then
   * leaves the left cluster too and sits in the right one, after the search.
   */
  hideQuickFilters?: boolean;
  /** The status roll-up under the grid — the board; the embedded tables (a vendor's, a truck's) leave it off. */
  showSummary?: boolean;
  /** Row checkboxes. */
  enableSelection?: boolean;
  /**
   * Export the checked work orders — their uuids only, never the board query,
   * so the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (scope + tab + panel
   * filters, search, sort) so the file matches the rows on screen, `rowCount`
   * their total. Draws the toolbar Export button.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}

export function WorkOrdersTable({
  onOpenWorkOrder,
  newWorkOrderHref,
  renderToolbar,
  tab = "all",
  driverUuid,
  truckUuid,
  trailerUuid,
  vendorUuid,
  hideToolbar = false,
  autoHeight = false,
  showSummary = false,
  searchable = false,
  hideQuickFilters = false,
  enableSelection = false,
  onExport,
  onExportAll,
  isExportDisabled,
}: WorkOrdersTableProps) {
  // Scoped mode only: confirm the backend filters on the driver path before
  // asking for it. Sending an unsupported clause would quietly return *every*
  // work order, which a driver-scoped section would present as this driver's.
  const scopeUuid = driverUuid ?? truckUuid ?? trailerUuid ?? vendorUuid;
  const scopeField = driverUuid
    ? WO_DRIVER_FILTER_FIELD
    : truckUuid
      ? WO_TRUCK_FILTER_FIELD
      : trailerUuid
        ? WO_TRAILER_FILTER_FIELD
        : WO_VENDOR_FILTER_FIELD;
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "work-orders",
    workOrdersWorkOrdersQueryConfig,
    // The config answers three questions: whether a scope path is filterable,
    // whether the active tab's clauses are, and what the toolbar's filter panel
    // may offer. A toolbarless host on the All tab asks the first one only.
    { enabled: Boolean(scopeUuid) || tab !== "all" || !hideToolbar },
  );
  const canFilterByScope = supportsFilter(queryConfig, scopeField, "$eq");
  const scopeFilter =
    scopeUuid && canFilterByScope
      ? JSON.stringify({ [scopeField]: { $eq: scopeUuid } })
      : undefined;

  /* The active tab's clauses, once the config confirms the endpoint honours
     every one of them. A clause it silently drops would widen the list back to
     every work order — an "Overdue" tab listing work that isn't overdue — so a
     tab that can't be expressed asks for nothing at all and says so. */
  const tabClauses = useMemo(() => workOrderTabClauses(tab, toIsoDate(new Date())), [tab]);
  const canFilterByTab = tabClauses.every((c) => supportsFilter(queryConfig, c.field, c.op));
  const tabFilter =
    tabClauses.length > 0 && canFilterByTab
      ? JSON.stringify(
          Object.fromEntries(tabClauses.map((c) => [c.field, { [c.op]: c.value }] as const)),
        )
      : undefined;

  // Toolbar filters (URL-synced), folded into whatever the scope already
  // narrowed by. A toolbarless host draws no panel, so it contributes none —
  // a stale `?filters=` from the page behind it must not narrow the section.
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const panelFilters = useMemo(
    () => (hideToolbar ? undefined : rulesToFiltersParam(rules, queryConfig)),
    [hideToolbar, rules, queryConfig],
  );
  const filters = mergeFiltersJson(mergeFiltersJson(scopeFilter, tabFilter), panelFilters);

  // URL-synced server sort; the WO API takes a single sort_by/sort_dir.
  const { sorting, onSortingChange } = useUrlTableSort(WO_SORT_FIELDS);
  const activeSort = sorting[0];
  // Querykit takes one `sort=field:dir` clause; `sort_by`/`sort_dir` are gone.
  const sort = activeSort
    ? `${WO_SORT_FIELDS[activeSort.id]}:${activeSort.desc ? "desc" : "asc"}`
    : undefined;

  // Text search, debounced before it hits the server. Only a toolbar that
  // draws the box contributes one.
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput.trim());
  const search = searchable && !hideToolbar && debouncedSearch ? debouncedSearch : undefined;

  // Hold the request while scoped or tabbed until the config answers, then
  // keep it off entirely if those clauses turn out not to be filterable.
  const listEnabled =
    (!scopeUuid || canFilterByScope) && (tabClauses.length === 0 || canFilterByTab);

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
  } = useInfiniteWorkOrdersQuery(
    {
      sort,
      filters,
      search,
    },
    { enabled: listEnabled },
  );

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the work orders on screen — the scope, the tab and the
     panel all being filter clauses on this one endpoint. Once the user narrows
     the board (panel filters or search) the Export button and dialog say how
     many rows the file will hold — the server total, `null` while it loads. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: search ?? null, sort: sort ?? null }),
    [filters, search, sort],
  );
  const isNarrowedByUser = rules.length > 0 || Boolean(search);
  const exportRowCount = isNarrowedByUser ? (listData ? total : null) : undefined;

  const scopeUnavailable = Boolean(scopeUuid) && !isConfigLoading && !canFilterByScope;
  const tabUnavailable = tabClauses.length > 0 && !isConfigLoading && !canFilterByTab;

  const updateMutation = useUpdateWorkOrderMutation();
  const deleteMutation = useDeleteWorkOrderMutation();
  const [deleteTarget, setDeleteTarget] = useState<WorkOrderRow | null>(null);

  // Only the fields the endpoint declares sortable — everything else keeps its
  // header inert rather than 422-ing the list on click.
  const sortableFields = queryConfig?.sortable ?? WO_SORTABLE_FALLBACK;

  const canCreate = useCan(PERMISSIONS.WORK_ORDER_CREATE);
  const canUpdate = useCan(PERMISSIONS.WORK_ORDER_UPDATE);
  const canDelete = useCan(PERMISSIONS.WORK_ORDER_DELETE);

  // Checked work orders go to the accounting system through the sync dialog —
  // on a list that draws its toolbar (an embedded section is reference data).
  const accountingSync = useWorkOrdersAccountingSync();
  const canSyncWorkOrders = accountingSync.offered && enableSelection && !hideToolbar;
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  // The accounting-system column: there while a company has one connected, or
  // a row was synced before it was disconnected.
  const showSyncColumn =
    !hideToolbar && (accountingSync.connected || rows.some((row) => row.accountingSync));

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => {
    const sortable = withServerSortability(
      getWorkOrderColumns({
        canUpdate,
        onOpenWorkOrder,
        onChangeStatus: (uuid, status) =>
          updateMutation.mutate({ uuid, data: { status: status as WorkOrderUpdate["status"] } }),
        onChangePriority: (uuid, priority) =>
          updateMutation.mutate({
            uuid,
            data: { priority: priority as WorkOrderUpdate["priority"] },
          }),
        // Deleting is the list's own action, so an embedded read-only host
        // (a truck's Maintenance tab) doesn't get it.
        onDeleteWorkOrder: hideToolbar || !canDelete ? undefined : setDeleteTarget,
        isMutating: deleteMutation.isPending,
        showCompany,
      }),
      WO_SORT_FIELDS,
      sortableFields,
    );
    // Beside the payment status: a work order is booked once it is completed and paid.
    return showSyncColumn
      ? withAccountingSyncColumn(sortable, (row) => row.accountingSync, {
          after: "paymentStatus",
        })
      : sortable;
  }, [
    onOpenWorkOrder,
    updateMutation,
    deleteMutation.isPending,
    hideToolbar,
    sortableFields,
    canUpdate,
    canDelete,
    showCompany,
    showSyncColumn,
  ]);

  // Which record the list is scoped to — names the empty/unavailable copy and
  // the saved-layout slot.
  const scopeLabel = driverUuid
    ? "driver"
    : truckUuid
      ? "truck"
      : trailerUuid
        ? "trailer"
        : vendorUuid
          ? "vendor"
          : null;

  const filterButton = (
    <QueryFilterButton
      config={queryConfig}
      isLoading={isConfigLoading}
      activeCount={activeFieldCount(rules)}
      open={filtersOpen}
      onOpenChange={setFiltersOpen}
      className={toolbarIconButtonClass}
    />
  );

  if (scopeUnavailable) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Work orders cannot be listed per {scopeLabel} yet.
      </p>
    );
  }

  return (
    <div className={cn("flex min-h-0 w-full flex-col gap-4", autoHeight ? "max-h-full" : "h-full")}>
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load work orders"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />
      <div className={cn("flex min-h-0 flex-col", !autoHeight && "flex-1")}>
        <DataGridTable
          autoHeight={autoHeight}
          // Per-scope id: a scoped list and the company list must not share a
          // slot for saved column widths and visibility.
          tableId={scopeLabel ? `work-orders-table-${scopeLabel}` : "work-orders-table-main"}
          emptyState={
            // The tab stays on screen when its clauses aren't supported — the
            // tabs live in this toolbar, and an early return would strand the
            // user on a view with no way back.
            tabUnavailable
              ? "This view isn't available yet — the work orders API can't filter on it."
              : scopeLabel
                ? `No work orders for this ${scopeLabel}.`
                : undefined
          }
          // The design-refresh bar toolbar over a gridded table: the filter
          // button and the Truck / Trailer / Driver quick filters on the left;
          // search, table settings, then the CTA on the right.
          toolbarVariant={hideToolbar ? undefined : "bar"}
          flushToolbar={!hideToolbar}
          columns={columns}
          data={rows}
          // Every scope — and every filtered tab — waits on the config before
          // it may ask; until then the list is still loading, not empty.
          isLoading={
            isLoading || ((Boolean(scopeUuid) || tabClauses.length > 0) && isConfigLoading)
          }
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          compactLayout
          // The page header already names the list; a second title inside the
          // toolbar only repeats it.
          renderToolbar={hideToolbar ? () => null : renderToolbar}
          /* The quick filters edit the same URL-synced rules as the panel; each
             renders nothing until the query-config declares its field. */
          renderToolbarLeft={
            hideToolbar || hideQuickFilters
              ? undefined
              : () => (
                  <div className="flex items-center gap-2">
                    {filterButton}
                    {WO_QUICK_FILTER_FIELDS.map((field) => (
                      <QueryQuickFilter
                        key={field}
                        config={queryConfig}
                        field={field}
                        rules={rules}
                        onChange={setRules}
                      />
                    ))}
                  </div>
                )
          }
          renderToolbarRight={
            searchable && !hideToolbar
              ? () => (
                  <SearchField
                    value={searchInput}
                    onChange={setSearchInput}
                    aria-label="Search work orders"
                    className="w-[240px]"
                  />
                )
              : undefined
          }
          enableSelection={enableSelection}
          // Rows are keyed by uuid (`WorkOrderRow.id`), so a selection survives
          // a filter change and the ids the grid hands back are the uuids.
          onExport={
            hideToolbar || !onExport
              ? undefined
              : (selected, exportFilters, selectedRowIds) =>
                  onExport(selectedRowIds ?? selected.map((row) => row.uuid), exportFilters)
          }
          onExportAll={hideToolbar ? undefined : onExportAll}
          isExportDisabled={isExportDisabled}
          exportQuery={exportQuery}
          exportRowCount={exportRowCount}
          exportSelectionViaToolbar
          // The checked rows' own bar — the export stays on the toolbar button.
          renderBulkActions={
            canSyncWorkOrders
              ? (selected, _table, { clearSelection }) => (
                  <AccountingSyncBulkButton
                    onSync={() =>
                      setSyncRequest(accountingSync.forWorkOrders(selected, clearSelection))
                    }
                  />
                )
              : undefined
          }
          serverSorting={{ sorting, onSortingChange }}
          // Without quick filters (the vendor page) the button stays on the
          // right, next to the search.
          renderToolbarEnd={hideToolbar || !hideQuickFilters ? undefined : filterButton}
          renderBeforeBody={
            hideToolbar ? undefined : (
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={WORK_ORDER_FILTER_OPTIONS}
                open={filtersOpen}
              />
            )
          }
          renderToolbarAfterSettings={
            hideToolbar || !newWorkOrderHref ? undefined : canCreate ? (
              <Button asChild className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none">
                <ScopedLink href={newWorkOrderHref}>
                  <Plus className="mr-1.5 size-4" />
                  Add work order
                </ScopedLink>
              </Button>
            ) : (
              // Stays visible but inert — a link can't be disabled.
              <Button disabled className="h-9 rounded-[10px] px-4 shadow-none">
                <Plus className="mr-1.5 size-4" />
                Add work order
              </Button>
            )
          }
        />

        {showSummary ? (
          /* Stuck to the viewport's bottom so the counts stay next to the rows
             they describe (the trailers board's strip). */
          <WorkOrdersSummaryBar
            filters={filters}
            search={search}
            enabled={listEnabled}
            className="sticky bottom-0 z-10 border-t border-line bg-surface px-1 py-2"
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this work order?"
        description={
          <>
            This permanently removes{" "}
            <span className="font-medium text-foreground">
              {deleteTarget?.workOrderNumber ?? ""}
            </span>{" "}
            and its line items.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          const target = deleteTarget;
          if (!target) return;
          deleteMutation.mutate(target.uuid, {
            onSuccess: () => {
              showSuccessToast(`Work order ${target.workOrderNumber} deleted`);
              setDeleteTarget(null);
            },
            onError: () => showErrorToast("Could not delete the work order"),
          });
        }}
      />
      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}

export default React.memo(WorkOrdersTable);
