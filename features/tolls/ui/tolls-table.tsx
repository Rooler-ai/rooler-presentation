"use client";

import { memo, useMemo, useState, type ReactNode } from "react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import {
  COMPANY_COLUMN_ID,
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useUrlParam } from "@/shared/hooks";
import { getApiErrorMessage } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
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
} from "@/shared/ui/query-filters";
import { tollTransactionsTollsQueryConfig } from "@/shared/api/generated/toll-transactions/toll-transactions";
import type { ExportQuery, TollTransactionRead } from "@/shared/api/generated/models";

import { useDeleteTollMutation } from "../hooks/use-toll-mutations";
import { useTollsAccountingSync } from "../hooks/use-tolls-accounting-sync";
import { useInfiniteTollsQuery } from "../hooks/use-tolls-query";
import { formatAgency, formatMoney } from "../lib/formatters";
import { TOLL_VIEWS, TOLL_VIEW_ORDER, parseTollView, type TollView } from "../model/labels";
import { EditTollDialog } from "./edit-toll-dialog";
import { TollDetailModal } from "./toll-detail-modal";
import { getTollColumns } from "./tolls-columns";

/**
 * Fields this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's view dropdown (Unassigned / Unattributed /
 * Pending review / Charged) writes them. Two controls over one filter
 * contradict each other; they stay available in the panel.
 */
const TOLLS_QUICK_FILTER_EXCLUDE = ["company_id", "truck.uuid", "charged", "billable"];

/** 36px square icon buttons of the design-refresh toolbar. */

/**
 * Querykit paths for the crossing → truck / device relations. The endpoint
 * declares both filterable in its `query-config`, but that set is
 * runtime-only, so scoped mode confirms one before asking — a clause the
 * backend drops would quietly return every truck's (or every tag's)
 * crossings as one's.
 */
const TOLL_TRUCK_FILTER_FIELD = "truck.uuid";
const TOLL_DEVICE_FILTER_FIELD = "device.uuid";
const TOLL_DRIVER_FILTER_FIELD = "driver.uuid";

/**
 * The reconciliation queue for toll crossings: views mirror the operator's
 * workflow (review → pending → charged, plus the parked pile), and the
 * QueryFilterPanel rides the unified envelope. Shell matches Fuel > Transactions
 * — design-refresh bar toolbar (view dropdown, filters, table settings in one
 * right-hand cluster) over a gridded table.
 */
export interface TollsTableProps {
  /** Extra toolbar-end content (e.g. the import button) — set in `app/`. */
  renderToolbarEnd?: ReactNode;
  /** Scope to one truck's crossings (the truck detail page's Fuel & Toll tab). */
  truckUuid?: string;
  /** Scope to one transponder's crossings (the toll device detail page). Mutually exclusive with `truckUuid`. */
  deviceUuid?: string;
  /** Scope to one driver's crossings (the driver detail page's Toll tab). */
  driverUuid?: string;
  /**
   * Drop the toolbar — the view dropdown and filters — leaving a bare
   * table, for hosts that embed the list as one section.
   */
  hideToolbar?: boolean;
  /** Size the grid to its rows instead of filling the host's height. */
  autoHeight?: boolean;
  /**
   * Drop the pinned Actions rail (edit / void), leaving a read-only list. For
   * hosts that show the crossings as reference data, not a work queue.
   */
  hideActions?: boolean;
  /**
   * URL param the filter panel reads its rules from. Give each embedded table a
   * distinct key so a stale `?filters=` can't silently narrow all of them.
   */
  filtersParamKey?: string;
  /**
   * Open the host's Assign dialog for a company-less, uncharged toll. Supplied
   * by the page (the dialog's form is shared with fuel, which this slice may
   * not import); withheld, or without `toll:update`, there is no Assign pill.
   */
  onAssign?: (toll: TollTransactionRead) => void;
  /**
   * Export the checked crossings — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Passing it is what turns row selection on.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (view + panel
   * filters) so the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}

export function TollsTable({
  renderToolbarEnd,
  truckUuid,
  deviceUuid,
  driverUuid,
  hideToolbar = false,
  autoHeight = true,
  hideActions = false,
  filtersParamKey,
  onAssign,
  onExport,
  onExportAll,
  isExportDisabled,
}: TollsTableProps = {}) {
  const canUpdate = useCan(PERMISSIONS.TOLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.TOLL_DELETE);
  // The view lives in `?view=` so the Unassigned queue can be linked to; the
  // writer merges into the current params, keeping `?company=` / `?filters=`.
  // An embedded (toolbar-less) table has no dropdown and never reads the
  // host page's param.
  const [viewParam, setViewParam] = useUrlParam("view", { method: "replace" });
  const view: TollView = hideToolbar ? "all" : parseTollView(viewParam);
  const setView = (next: TollView) => setViewParam(next === "all" ? null : next);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  // The staged toll outlives the dialog's close animation on purpose — clearing
  // it with `open` would blank the description mid-exit.
  const [editingToll, setEditingToll] = useState<TollTransactionRead | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deletingToll, setDeletingToll] = useState<TollTransactionRead | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "tolls",
    tollTransactionsTollsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // Scoped mode: confirm the endpoint filters on the truck/device path before
  // asking, then fold that clause into whatever the panel already narrowed
  // by. Truck wins if a host somehow passes both — they're mutually exclusive
  // in practice (one scope per host).
  const scopeField = truckUuid
    ? TOLL_TRUCK_FILTER_FIELD
    : deviceUuid
      ? TOLL_DEVICE_FILTER_FIELD
      : driverUuid
        ? TOLL_DRIVER_FILTER_FIELD
        : null;
  const scopeValue = truckUuid ?? deviceUuid ?? driverUuid ?? null;
  const scoped = Boolean(scopeField);
  const canFilterByScope = scopeField ? supportsFilter(queryConfig, scopeField, "$eq") : false;
  const scopeFilter =
    scopeField && scopeValue && canFilterByScope
      ? JSON.stringify({ [scopeField]: { $eq: scopeValue } })
      : undefined;
  const filters = scoped ? mergeFiltersJson(scopeFilter, panelFilters) : panelFilters;

  // Only offer views whose filter the endpoint actually supports — the
  // filterable set is runtime-only, so a hardcoded fragment could quietly
  // return the wrong rows. Unsupported views simply don't appear.
  const availableViews = useMemo(
    () =>
      TOLL_VIEW_ORDER.filter((key) =>
        TOLL_VIEWS[key].requires.every((r) => supportsFilter(queryConfig, r.field, r.op)),
      ),
    [queryConfig],
  );

  const activeView = availableViews.includes(view) ? view : "all";

  const {
    data: listData,
    total,
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteTollsQuery({
    viewFilter: TOLL_VIEWS[activeView].filter,
    filters,
    // Hold the request while scoped until the config confirms the scope
    // path is filterable — otherwise keep it off entirely rather than list
    // every truck's (or every tag's) crossings as one's.
    // A linked view (`?view=unassigned`) waits for the config too, so the
    // first request is the queue rather than every toll.
    enabled: (!scoped || canFilterByScope) && (view === "all" || !isConfigLoading),
  });

  /* Export sends the request the list just made (minus paging): the view is a
     filter clause on this one endpoint, so it travels inside `filters` with
     the panel's — the same `{ filters }` query the Tolls report sends under
     `toll_transactions`. Once the user narrows the board with panel filters
     the Export button and dialog say how many rows the file will hold (`null`
     while it loads); a view alone is not "narrowed", like a tab. */
  const viewFilter = TOLL_VIEWS[activeView].filter;
  const exportQuery = useMemo<ExportQuery>(
    () => ({
      filters:
        mergeFiltersJson(viewFilter ? JSON.stringify(viewFilter) : undefined, filters) ?? null,
      search: null,
      sort: null,
    }),
    [viewFilter, filters],
  );
  const exportRowCount = rules.length > 0 ? (listData ? total : null) : undefined;

  const deleteMutation = useDeleteTollMutation();

  // Under one company (one selected, or a one-company org) the Company column
  // would repeat that name on every row, so it goes — read on every render,
  // because a selection change is a shallow `?company=` replace, not a remount.
  // Hidden until the accessible companies are known (no column flashing in).
  const showCompany = useShowCompanyColumn();

  // Checked tolls go to the accounting system through the sync dialog — on the
  // board only (an embedded section is reference data, with no selection).
  const accountingSync = useTollsAccountingSync();
  const canSyncTolls = accountingSync.offered && !hideToolbar;
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  // The accounting-system column: there while a company has one connected, or
  // a row was synced before it was disconnected.
  const showSyncColumn =
    !hideToolbar && (accountingSync.connected || rows.some((row) => row.accounting_sync));

  const columns = useMemo(() => {
    const all = getTollColumns({
      showHeaderIcons: false,
      // Withholding both handlers is what drops the Actions column — the
      // factory only appends it when there is something to put in it. RBAC
      // withholds them the same way.
      onEdit:
        hideActions || !canUpdate
          ? undefined
          : (toll) => {
              setEditingToll(toll);
              setEditOpen(true);
            },
      onDelete:
        hideActions || !canDelete
          ? undefined
          : (toll) => {
              setDeletingToll(toll);
              setDeleteOpen(true);
            },
      // Filing moves money to a company's ledger — `toll:update` only.
      onAssign: hideActions || !canUpdate ? undefined : onAssign,
    });
    // Every row is this truck's (or this tag's) — the column that names it
    // would just repeat one value.
    const hiddenColumnId = truckUuid
      ? "truck"
      : deviceUuid
        ? "device_number"
        : driverUuid
          ? "driver"
          : null;
    const kept = all.filter(
      (column) => column.id !== hiddenColumnId && (showCompany || column.id !== COMPANY_COLUMN_ID),
    );
    // After the toll's own states (attribution, charged, billable).
    return showSyncColumn
      ? withAccountingSyncColumn(kept, (toll) => toll.accounting_sync, {
          after: "billable_override",
        })
      : kept;
  }, [
    truckUuid,
    deviceUuid,
    driverUuid,
    showCompany,
    hideActions,
    canUpdate,
    canDelete,
    onAssign,
    showSyncColumn,
  ]);

  const handleDeleteConfirm = () => {
    if (!deletingToll) return;
    deleteMutation.mutate(deletingToll.uuid, {
      onSuccess: () => {
        showSuccessToast("Toll voided");
        setDeleteOpen(false);
      },
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to void the toll")),
    });
  };

  if (scoped && !isConfigLoading && !canFilterByScope) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {truckUuid
          ? "Tolls cannot be listed per truck yet."
          : deviceUuid
            ? "Tolls cannot be listed per transponder yet."
            : "Tolls cannot be listed per driver yet."}
      </p>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-col", hideToolbar ? "max-h-full" : "flex-1")}>
      <DataGridTable
        // Per-scope id: the column sets differ, so their saved visibility and
        // widths must not share a slot.
        tableId={
          truckUuid
            ? "tolls-truck"
            : deviceUuid
              ? "tolls-device"
              : driverUuid
                ? "tolls-driver"
                : "tolls"
        }
        autoHeight={autoHeight}
        toolbarVariant={hideToolbar ? undefined : "bar"}
        compactLayout
        flushToolbar
        emptyState={
          truckUuid
            ? "No tolls for this truck."
            : deviceUuid
              ? "No crossings for this transponder."
              : driverUuid
                ? "No tolls for this driver."
                : undefined
        }
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading || (scoped && isConfigLoading)}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onRowClick={(row) => setSelectedUuid(row.uuid)}
        enableSelection={Boolean(onExport) || canSyncTolls}
        // Rows are keyed by uuid (`getRowId`), so a selection survives a filter
        // change and the ids the grid hands back are the uuids.
        onExport={
          onExport
            ? (selected, exportFilters, selectedRowIds) =>
                onExport(selectedRowIds ?? selected.map((row) => row.uuid), exportFilters)
            : undefined
        }
        onExportAll={onExportAll}
        isExportDisabled={isExportDisabled}
        exportQuery={onExportAll ? exportQuery : undefined}
        exportRowCount={onExportAll ? exportRowCount : undefined}
        exportSelectionViaToolbar={Boolean(onExport)}
        // The checked rows' own bar — the export stays on the toolbar button.
        renderBulkActions={
          canSyncTolls
            ? (selected, _table, { clearSelection }) => (
                <AccountingSyncBulkButton
                  onSync={() => setSyncRequest(accountingSync.forTolls(selected, clearSelection))}
                />
              )
            : undefined
        }
        // Embedded per truck, the design shows a bare title over a bare table.
        renderToolbar={hideToolbar ? () => null : undefined}
        // The view dropdown leads the right cluster.
        renderToolbarRight={
          hideToolbar
            ? undefined
            : () => (
                <Select value={activeView} onValueChange={(v) => setView(v as TollView)}>
                  <SelectTrigger
                    className="h-9 w-[220px] rounded-[10px] border-line shadow-none"
                    aria-label="Filter by view"
                  >
                    <SelectValue placeholder="All tolls" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableViews.map((value) => (
                      <SelectItem key={value} value={value}>
                        {TOLL_VIEWS[value].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
        }
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={
          hideToolbar
            ? undefined
            : () => (
                <QueryQuickFilters
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  exclude={TOLLS_QUICK_FILTER_EXCLUDE}
                />
              )
        }
        renderToolbarEnd={
          hideToolbar ? undefined : (
            <>
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
              {renderToolbarEnd}
            </>
          )
        }
        renderBeforeBody={
          hideToolbar ? undefined : (
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load tolls"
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
          )
        }
      />

      <TollDetailModal
        tollUuid={selectedUuid}
        open={Boolean(selectedUuid)}
        onOpenChange={(next) => {
          if (!next) setSelectedUuid(null);
        }}
      />

      <EditTollDialog open={editOpen} onOpenChange={setEditOpen} toll={editingToll} />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        contentClassName="sm:max-w-sm"
        title="Void this toll?"
        description={
          <>
            {deletingToll
              ? `The ${formatMoney(deletingToll.toll_charge, deletingToll.currency)} crossing at ${formatAgency(deletingToll)} `
              : "This toll "}
            drops out of the list and the import&apos;s company expense is restated. Re-importing
            the same statement will not bring it back.
          </>
        }
        confirmLabel="Void"
        pendingLabel="Voiding…"
        variant="default"
        isPending={deleteMutation.isPending}
        onConfirm={handleDeleteConfirm}
      />
      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}

export default memo(TollsTable);
