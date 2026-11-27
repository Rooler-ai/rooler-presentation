"use client";

import { memo, useMemo, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  COMPANY_COLUMN_ID,
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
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
import { fuelTransactionsQueryConfig } from "@/shared/api/generated/fuel-transactions/fuel-transactions";
import type { ExportQuery, FuelTransactionRead } from "@/shared/api/generated/models";

import { useDeleteFuelTransactionMutation } from "../hooks/use-fuel-transaction-mutations";
import { useFuelTransactionsAccountingSync } from "../hooks/use-fuel-transactions-accounting-sync";
import { useInfiniteFuelTransactionsQuery } from "../hooks/use-fuel-transactions-query";
import { formatMoney } from "../lib/formatters";
import {
  FUEL_TRANSACTION_VIEWS,
  FUEL_TRANSACTION_VIEW_ORDER,
  parseFuelTransactionView,
  type FuelTransactionView,
} from "../model/labels";
import { AssignFuelTransactionDialog } from "./assign-fuel-transaction-dialog";
import { EditFuelTransactionDialog } from "./edit-fuel-transaction-dialog";
import { FuelTransactionDetailModal } from "./fuel-transaction-detail-modal";
import { FuelTransactionFormDialog } from "./fuel-transaction-form-dialog";
import { getFuelTransactionColumns } from "./fuel-transactions-columns";

/**
 * Fields this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's view dropdown (Unassigned / Unattributed /
 * Pending review / Charged) writes them. Two controls over one filter
 * contradict each other; they stay available in the panel.
 */
const FUEL_TRANSACTIONS_QUICK_FILTER_EXCLUDE = ["company_id", "driver.uuid", "charged", "billable"];

/** 36px square icon buttons of the design-refresh toolbar (Figma 1136:75655). */

/**
 * Querykit paths for the purchase → driver / truck relations. The endpoint
 * declares both filterable in its `query-config`, but that set is runtime-only,
 * so scoped mode confirms it before asking — a clause the backend drops would
 * quietly return every driver's purchases as one driver's.
 */
const FUEL_TXN_DRIVER_FILTER_FIELD = "driver.uuid";
const FUEL_TXN_TRUCK_FILTER_FIELD = "truck.uuid";

/**
 * The reconciliation queue for card purchases (Figma 1136:75647): views mirror
 * the operator's workflow (review → pending → charged, plus the parked pile),
 * and the QueryFilterPanel rides the unified envelope. The design-refresh
 * bar toolbar keeps the view dropdown, filters, table settings and the
 * "Add purchase" CTA in one right-hand cluster over a gridded table.
 */
export interface FuelTransactionsTableProps {
  /** Extra toolbar-end content (e.g. the import button) — set in `app/`. */
  renderToolbarEnd?: ReactNode;
  /** Scope to one driver's purchases (the driver detail page's Fuel tab). */
  driverUuid?: string;
  /** Scope to one truck's purchases (the truck detail page's Fuel & Toll tab). */
  truckUuid?: string;
  /**
   * Drop the toolbar — the view dropdown, filters and the Add-purchase
   * CTA — leaving a bare table, for hosts that embed the list as one section.
   */
  hideToolbar?: boolean;
  /** Size the grid to its rows instead of filling the host's height. */
  autoHeight?: boolean;
  /**
   * Drop the pinned Actions rail (edit / void), leaving a read-only list. For
   * hosts that show the purchases as reference data, not a work queue.
   */
  hideActions?: boolean;
  /**
   * URL param the filter panel reads its rules from. Give each embedded table a
   * distinct key so a stale `?filters=` can't silently narrow all of them.
   */
  filtersParamKey?: string;
  /**
   * Export the checked purchases — their uuids only, never the board query, so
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

export function FuelTransactionsTable({
  renderToolbarEnd,
  driverUuid,
  truckUuid,
  hideToolbar = false,
  autoHeight = true,
  hideActions = false,
  filtersParamKey,
  onExport,
  onExportAll,
  isExportDisabled,
}: FuelTransactionsTableProps = {}) {
  const canCreate = useCan(PERMISSIONS.FUEL_TRANSACTION_CREATE);
  const canUpdate = useCan(PERMISSIONS.FUEL_TRANSACTION_UPDATE);
  const canDelete = useCan(PERMISSIONS.FUEL_TRANSACTION_DELETE);
  // The view lives in `?view=` so the Unassigned queue can be linked to; the
  // writer merges into the current params, keeping `?company=` / `?filters=`.
  // An embedded (toolbar-less) table has no dropdown and never reads the
  // host page's param.
  const [viewParam, setViewParam] = useUrlParam("view", { method: "replace" });
  const view: FuelTransactionView = hideToolbar ? "all" : parseFuelTransactionView(viewParam);
  const setView = (next: FuelTransactionView) => setViewParam(next === "all" ? null : next);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  // The staged purchase outlives its dialog's close animation on purpose —
  // clearing it with `open` would blank the title/description mid-exit.
  const [editingTxn, setEditingTxn] = useState<FuelTransactionRead | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deletingTxn, setDeletingTxn] = useState<FuelTransactionRead | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [assigningTxn, setAssigningTxn] = useState<FuelTransactionRead | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "fuel-transactions",
    fuelTransactionsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // Scoped mode: confirm the endpoint filters on the owner's path before
  // asking, then fold that clause into whatever the panel already narrowed by.
  const scope = driverUuid
    ? // The scoping column would repeat one value on every row, so it goes.
      { field: FUEL_TXN_DRIVER_FILTER_FIELD, uuid: driverUuid, noun: "driver", columnId: "driver" }
    : truckUuid
      ? { field: FUEL_TXN_TRUCK_FILTER_FIELD, uuid: truckUuid, noun: "truck", columnId: "truck" }
      : null;
  const canFilterByScope = scope !== null && supportsFilter(queryConfig, scope.field, "$eq");
  const scopeFilter =
    scope && canFilterByScope ? JSON.stringify({ [scope.field]: { $eq: scope.uuid } }) : undefined;
  const filters = scope ? mergeFiltersJson(scopeFilter, panelFilters) : panelFilters;
  const scopeColumnId = scope?.columnId;

  // Only offer views whose filter the endpoint actually supports — the
  // filterable set is runtime-only, so a hardcoded fragment could quietly
  // return the wrong rows. Unsupported views simply don't appear.
  const availableViews = useMemo(
    () =>
      FUEL_TRANSACTION_VIEW_ORDER.filter((key) =>
        FUEL_TRANSACTION_VIEWS[key].requires.every((r) =>
          supportsFilter(queryConfig, r.field, r.op),
        ),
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
  } = useInfiniteFuelTransactionsQuery({
    viewFilter: FUEL_TRANSACTION_VIEWS[activeView].filter,
    filters,
    // Hold the request while scoped until the config confirms the owner's
    // path is filterable — otherwise keep it off entirely rather than list
    // every truck's purchases as one truck's.
    // A linked view (`?view=unassigned`) waits for the config too, so the
    // first request is the queue rather than every purchase.
    enabled: (!scope || canFilterByScope) && (view === "all" || !isConfigLoading),
  });

  /* Export sends the request the list just made (minus paging): the view is a
     filter clause on this one endpoint, so it travels inside `filters` with
     the panel's — the same `{ filters }` query the Fuel report sends under
     `fuel_transactions`. Once the user narrows the board with panel filters
     the Export button and dialog say how many rows the file will hold (`null`
     while it loads); a view alone is not "narrowed", like a tab. */
  const viewFilter = FUEL_TRANSACTION_VIEWS[activeView].filter;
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

  const deleteMutation = useDeleteFuelTransactionMutation();

  // Under one company (one selected, or a one-company org) the Company column
  // would repeat that name on every row, so it goes — read on every render,
  // because a selection change is a shallow `?company=` replace, not a remount.
  // Hidden until the accessible companies are known (no column flashing in).
  const showCompany = useShowCompanyColumn();

  // Checked purchases go to the accounting system through the sync dialog — on
  // the board only (an embedded section is reference data, with no selection).
  const accountingSync = useFuelTransactionsAccountingSync();
  const canSyncPurchases = accountingSync.offered && !hideToolbar;
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  // The accounting-system column: there while a company has one connected, or
  // a row was synced before it was disconnected.
  const showSyncColumn =
    !hideToolbar && (accountingSync.connected || rows.some((row) => row.accounting_sync));

  const columns = useMemo(() => {
    const all = getFuelTransactionColumns({
      showHeaderIcons: false,
      // Withholding both handlers is what drops the Actions column — the
      // factory only appends it when there is something to put in it. RBAC
      // withholds them the same way.
      onEdit:
        hideActions || !canUpdate
          ? undefined
          : (txn) => {
              setEditingTxn(txn);
              setEditOpen(true);
            },
      onDelete:
        hideActions || !canDelete
          ? undefined
          : (txn) => {
              setDeletingTxn(txn);
              setDeleteOpen(true);
            },
      // Filing moves money to a company's ledger — `fuel_transaction:update` only.
      onAssign:
        hideActions || !canUpdate
          ? undefined
          : (txn) => {
              setAssigningTxn(txn);
              setAssignOpen(true);
            },
    });
    const kept = all.filter(
      (column) => column.id !== scopeColumnId && (showCompany || column.id !== COMPANY_COLUMN_ID),
    );
    // After the purchase's own states (attribution, charged, billable).
    return showSyncColumn
      ? withAccountingSyncColumn(kept, (txn) => txn.accounting_sync, {
          after: "billable_override",
        })
      : kept;
  }, [scopeColumnId, showCompany, hideActions, canUpdate, canDelete, showSyncColumn]);

  const handleDeleteConfirm = () => {
    if (!deletingTxn) return;
    deleteMutation.mutate(deletingTxn.uuid, {
      onSuccess: () => {
        showSuccessToast("Purchase voided");
        setDeleteOpen(false);
      },
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to void the purchase")),
    });
  };

  if (scope && !isConfigLoading && !canFilterByScope) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Purchases cannot be listed per {scope.noun} yet.
      </p>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-col", hideToolbar ? "max-h-full" : "flex-1")}>
      <DataGridTable
        // Per-scope id: the column sets differ, so their saved visibility and
        // widths must not share a slot.
        tableId={scope ? `fuel-transactions-${scope.noun}` : "fuel-transactions"}
        autoHeight={autoHeight}
        toolbarVariant={hideToolbar ? undefined : "bar"}
        compactLayout
        flushToolbar
        emptyState={scope ? `No purchases for this ${scope.noun}.` : undefined}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading || (Boolean(scope) && isConfigLoading)}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onRowClick={(row) => setSelectedUuid(row.uuid)}
        enableSelection={Boolean(onExport) || canSyncPurchases}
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
          canSyncPurchases
            ? (selected, _table, { clearSelection }) => (
                <AccountingSyncBulkButton
                  onSync={() =>
                    setSyncRequest(accountingSync.forPurchases(selected, clearSelection))
                  }
                />
              )
            : undefined
        }
        // Embedded per driver, the design shows a bare title over a bare table.
        renderToolbar={hideToolbar ? () => null : undefined}
        // The view dropdown leads the right cluster.
        renderToolbarRight={
          hideToolbar
            ? undefined
            : () => (
                <Select value={activeView} onValueChange={(v) => setView(v as FuelTransactionView)}>
                  <SelectTrigger
                    className="h-9 w-[220px] rounded-[10px] border-line shadow-none"
                    aria-label="Filter by view"
                  >
                    <SelectValue placeholder="All purchases" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableViews.map((value) => (
                      <SelectItem key={value} value={value}>
                        {FUEL_TRANSACTION_VIEWS[value].label}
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
                  exclude={FUEL_TRANSACTIONS_QUICK_FILTER_EXCLUDE}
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
        renderToolbarAfterSettings={
          hideToolbar || !canCreate ? undefined : (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="mr-1.5 size-4" />
              Add purchase
            </Button>
          )
        }
        renderBeforeBody={
          hideToolbar ? undefined : (
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load fuel transactions"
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

      <FuelTransactionDetailModal
        txnUuid={selectedUuid}
        open={Boolean(selectedUuid)}
        onOpenChange={(next) => {
          if (!next) setSelectedUuid(null);
        }}
      />

      <FuelTransactionFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EditFuelTransactionDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        transaction={editingTxn}
      />
      <AssignFuelTransactionDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        transaction={assigningTxn}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        contentClassName="sm:max-w-sm"
        title="Void this purchase?"
        description={
          <>
            {deletingTxn
              ? `The ${formatMoney(deletingTxn.net_amount, deletingTxn.currency)} purchase on card •••• ${
                  deletingTxn.card?.last4?.trim() || deletingTxn.card_number.slice(-4)
                } `
              : "This purchase "}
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

export default memo(FuelTransactionsTable);
