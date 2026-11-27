"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, Lock, LockOpen, Trash2, Undo2 } from "lucide-react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  BulkActionsDropdown,
  tableDropdownMenuItemIconClassName,
  type BulkActionItem,
} from "@/shared/ui/table-toolbar";
import { getApiErrorMessage } from "@/shared/lib/errors";
import {
  ConfirmDialog,
  PdfViewerSheet,
  SearchField,
  copyToClipboardWithToast,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
} from "@/shared/ui";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import {
  DriverPayrollLineStatus,
  type DriverPayrollLineStatus as SettlementStatus,
  type ExportQuery,
} from "@/shared/api/generated/models";
import { accountingApV2DriverPayrollLinesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-driver-payroll-lines/accounting-—-ap-v2-driver-payroll-lines";

import { useInfiniteDriverPayrollLinesQuery } from "../hooks/use-driver-payroll-lines-query";
import { useSettlementListAccountingSync } from "../hooks/use-settlement-list-accounting-sync";
import { driverPayrollLinesExportQuery } from "../lib/list-params";
import {
  useDeleteDriverPayrollLineMutation,
  useLockDriverPayrollLineMutation,
  useRecallDriverPayrollLineMutation,
  useTransitionDriverPayrollLineMutation,
  useUnlockDriverPayrollLineMutation,
} from "../hooks/use-driver-payroll-line-mutations";
import { DRIVER_PAYROLL_LINE_STATUS_CONFIG } from "../model/status-config";
import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";
import { LockSettlementDialog } from "./lock-settlement-dialog";
import {
  STATEMENTS_TAB_ONLY_COLUMN_IDS,
  getRunSettlementsColumns,
} from "./run-settlements-columns";
import { SendSettlementDialog, type SendSettlementTarget } from "./send-settlement-dialog";
import type { DriverPayrollLineRow } from "../model/driver-payroll-line";

export interface RunSettlementsTableProps {
  /** Scope to a single run's settlements. Omit for the company-wide Statements
   * tab, which lists every driver-payroll-line across all runs. */
  runUuid?: string;
  /** Scope to one driver's settlements across every run (driver detail page).
   * Combines with `runUuid`; on its own it lists the driver's whole history. */
  driverUuid?: string;
  /** Navigate to a settlement's detail route. Receives the full row so the
   * company-wide caller can resolve the run-scoped URL from `run_uuid`. */
  onOpenSettlement: (row: DriverPayrollLineRow) => void;
  /** Rendered at the trailing end of the toolbar, after the settings gear
   * (e.g. the run's green "Add drivers" CTA). */
  toolbarAfterSettings?: ReactNode;
  /** When true, rows are selectable and a bulk "Remove from run" action is offered
   * (draft runs only — the backend locks the roster once reviewed). Ignored in
   * company-wide mode. */
  editable?: boolean;
  /** Fill the parent's height instead of capping at ~640px — used when the table
   * owns a full page/tab (Statements) rather than sitting inside a run detail. */
  fillHeight?: boolean;
  /** Wire the toolbar's "Export" button (Figma order: filters → export
   * → settings). Supplied by the app layer via `useTableExport` so the feature
   * doesn't import the data-export feature directly. Called with the list's own
   * query — run / driver scope, filters and search — so the file matches the
   * rows on screen. */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  /** The ticked statements only, by uuid — on the toolbar Export button.
   * Supplying it also turns on the row checkboxes. */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /** Disables the export button while the exportable-tables list is loading or
   * the backend hasn't registered this table yet. */
  isExportDisabled?: boolean;
  /**
   * Drop the toolbar — sort, filters and export — leaving a bare table.
   * For hosts that embed the list as one titled section among several (the
   * driver detail page's Accounting tab). Row-level actions stay.
   */
  hideToolbar?: boolean;
  /**
   * Size the grid to its rows instead of filling the host's height — few rows
   * then leave the space below them free. It still shrinks and scrolls once the
   * rows exceed a height the host caps. Takes precedence over `fillHeight`.
   */
  autoHeight?: boolean;
  /**
   * Query-param the filter panel reads/writes. Override when more than one
   * filterable table shares a route, so their `?filters=` state does not collide.
   */
  filtersParamKey?: string;
}

export function RunSettlementsTable({
  runUuid,
  driverUuid,
  onOpenSettlement,
  toolbarAfterSettings,
  editable = false,
  fillHeight = false,
  onExportAll,
  onExport,
  isExportDisabled,
  hideToolbar = false,
  autoHeight = false,
  filtersParamKey,
}: RunSettlementsTableProps) {
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);
  // Bulk "Remove from run" only makes sense scoped to a run, and only while
  // its roster is still open (`editable`).
  const isEditable = editable && Boolean(runUuid) && canDelete;
  // Bulk Settle / Recall / Lock / Unlock: the run page, whatever the run's
  // status — settling happens after review, so it can't hang off `editable`.
  const canBulkStatus = Boolean(runUuid) && canUpdate;
  // Checked statements go to the accounting system through the sync dialog —
  // on the run page and the company-wide Statements tab alike, wherever the
  // table draws its toolbar.
  const accountingSync = useSettlementListAccountingSync();
  const canSync = accountingSync.offered && !hideToolbar;
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  // Exporting a few statements is reason enough for checkboxes — that is what
  // turns them on for the company-wide Statements tab, which has no bulk
  // status actions of its own.
  const selectionEnabled = isEditable || canBulkStatus || canSync || Boolean(onExport);
  // Inside one run, the run's own filters drop out of the quick-filter row.
  const isRunScoped = Boolean(runUuid) && !hideToolbar;
  // Server-side search across the statement's searchable fields, debounced so a
  // keystroke isn't a request. The box renders wherever the toolbar does.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-driver-payroll-lines",
    accountingApV2DriverPayrollLinesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  /**
   * Scoped to one run, any `payroll_run.*` filter (the run, its pay period) can
   * only match that same run, so none earns a quick-filter slot. Read off the
   * config instead of naming fields; they stay reachable in the panel.
   */
  const quickFilterExclude = useMemo(
    () =>
      isRunScoped
        ? (queryConfig?.quick_filters ?? []).filter((field) => field.startsWith("payroll_run."))
        : undefined,
    [isRunScoped, queryConfig],
  );

  const listParams = useMemo(
    () => ({
      payroll_run_uuid: runUuid ?? undefined,
      driver_uuid: driverUuid ?? undefined,
      filters,
      search: search || undefined,
    }),
    [runUuid, driverUuid, filters, search],
  );
  const exportQuery = useMemo(() => driverPayrollLinesExportQuery(listParams), [listParams]);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    total,
    data: listData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteDriverPayrollLinesQuery(listParams);
  // Once the user narrows the list (panel filters or search) the Export button
  // and dialog carry its server total — `null` while it loads. A run / driver
  // scope alone is not narrowing.
  const exportRowCount =
    rules.length > 0 || Boolean(search) ? (listData ? total : null) : undefined;
  // The bulk menu keeps only the real bulk actions; Export lives on the toolbar.
  const hasMenuActions = isEditable || canBulkStatus;
  const hasBulkActions = hasMenuActions || canSync;

  const deleteMutation = useDeleteDriverPayrollLineMutation();
  const lockMutation = useLockDriverPayrollLineMutation();
  const unlockMutation = useUnlockDriverPayrollLineMutation();

  const { onOpenDriver } = useEntityDetailUrlOpeners();
  const transitionMutation = useTransitionDriverPayrollLineMutation();
  const recallMutation = useRecallDriverPayrollLineMutation();

  // Which row's status change is in flight — disables just that row's select.
  const pendingStatusUuid = transitionMutation.isPending
    ? (transitionMutation.variables?.dplUuid ?? null)
    : recallMutation.isPending
      ? (recallMutation.variables ?? null)
      : null;

  // `mutate` is referentially stable across renders, so these callbacks (and the
  // columns built from them) only change when `pendingStatusUuid` does.
  const { mutate: transitionStatus } = transitionMutation;
  const { mutate: recallStatus } = recallMutation;

  const onTransitionStatus = useCallback(
    (dplUuid: string, target: SettlementStatus) =>
      transitionStatus(
        { dplUuid, data: { status: target } },
        {
          onSuccess: () =>
            showSuccessToast(
              `Statement ${DRIVER_PAYROLL_LINE_STATUS_CONFIG[target].label.toLowerCase()}.`,
            ),
          onError: (error) =>
            showErrorToast(getApiErrorMessage(error, "Status change was rejected.")),
        },
      ),
    [transitionStatus],
  );

  const onRecallStatus = useCallback(
    (dplUuid: string) =>
      recallStatus(dplUuid, {
        onSuccess: () => showSuccessToast("Statement recalled to unsettled."),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Could not recall the settlement.")),
      }),
    [recallStatus],
  );

  // ── Bulk actions ────────────────────────────────────────────────────────
  // Each item stages in a confirm dialog, then runs row by row (the endpoints
  // are per-settlement); one toast sums it up, the first failure's message
  // included, so a partial run isn't silently half-done.
  type BulkKind = "settle" | "recall" | "lock" | "unlock" | "remove";
  const [bulk, setBulk] = useState<{
    kind: BulkKind;
    rows: DriverPayrollLineRow[];
    clear: () => void;
  } | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);

  const BULK_COPY: Record<
    BulkKind,
    { title: string; description: string; confirm: string; pending: string; done: string }
  > = {
    settle: {
      title: "Settle the selected statements?",
      description: "Confirms disbursement — marks each driver as paid for their statement.",
      confirm: "Settle",
      pending: "Settling…",
      done: "settled",
    },
    recall: {
      title: "Recall the selected statements?",
      description:
        "Sends each back to unsettled so its lines can be edited again, releases its lock, and reverses the loan / escrow paydown it applied.",
      confirm: "Recall",
      pending: "Recalling…",
      done: "recalled",
    },
    lock: {
      title: "Lock the selected statements?",
      description:
        "Freezes their figures without settling them — every edit beneath is refused until unlocked. Statuses stay as they are.",
      confirm: "Lock",
      pending: "Locking…",
      done: "locked",
    },
    unlock: {
      title: "Unlock the selected statements?",
      description:
        "Lifts the freeze so their lines can be edited again. Nothing is recalled and no realized balance is reversed.",
      confirm: "Unlock",
      pending: "Unlocking…",
      done: "unlocked",
    },
    remove: {
      title: "Remove the selected statements from the run?",
      description:
        "Soft-deletes each driver settlement and its child rows (loads, charges, pay lines). They stay out of the run.",
      confirm: "Remove",
      pending: "Removing…",
      done: "removed from the run",
    },
  };

  const runBulk = async () => {
    if (!bulk) return;
    const { kind, rows: targets, clear } = bulk;
    const perRow = (row: DriverPayrollLineRow): Promise<unknown> => {
      switch (kind) {
        case "settle":
          return transitionMutation.mutateAsync({
            dplUuid: row.uuid,
            data: { status: DriverPayrollLineStatus.settled },
          });
        case "recall":
          return recallMutation.mutateAsync(row.uuid);
        case "lock":
          return lockMutation.mutateAsync({ dplUuid: row.uuid, data: {} });
        case "unlock":
          return unlockMutation.mutateAsync(row.uuid);
        case "remove":
          // isEditable guarantees runUuid is defined.
          return deleteMutation.mutateAsync({ dplUuid: row.uuid, runUuid: runUuid! });
      }
    };
    setBulkRunning(true);
    let done = 0;
    let firstError: unknown = null;
    for (const row of targets) {
      try {
        await perRow(row);
        done += 1;
      } catch (error) {
        firstError ??= error;
      }
    }
    setBulkRunning(false);
    setBulk(null);
    const noun = (n: number) => `${n} statement${n === 1 ? "" : "s"}`;
    if (firstError === null) {
      showSuccessToast(`${noun(done)} ${BULK_COPY[kind].done}.`);
      clear();
    } else {
      showErrorToast(
        `${noun(targets.length - done)} of ${targets.length} could not be ${BULK_COPY[kind].done}: ${getApiErrorMessage(firstError, "request rejected")}`,
      );
      if (done > 0) clear();
    }
  };

  /**
   * The menu behind "N selected", each item naming how many rows it applies to:
   * Settle the unsettled and Recall the settled, Lock the unlocked and Unlock
   * the locked, and — while the roster is open — Remove the unlocked from the
   * run (the backend refuses to remove a locked statement).
   */
  const bulkActionsFor = (
    selected: DriverPayrollLineRow[],
    clear: () => void,
  ): BulkActionItem[] => {
    const stage = (kind: BulkKind, targets: DriverPayrollLineRow[]) => () =>
      setBulk({ kind, rows: targets, clear });
    const unsettled = selected.filter((r) => r.status === DriverPayrollLineStatus.unsettled);
    const settled = selected.filter((r) => r.status === DriverPayrollLineStatus.settled);
    const locked = selected.filter((r) => r.is_locked);
    const unlocked = selected.filter((r) => !r.is_locked);
    const items: BulkActionItem[] = [];
    if (canBulkStatus) {
      items.push(
        {
          key: "settle",
          label: `Settle (${unsettled.length})`,
          icon: <CheckCircle2 className={tableDropdownMenuItemIconClassName} aria-hidden />,
          disabled: unsettled.length === 0,
          onClick: stage("settle", unsettled),
        },
        {
          key: "recall",
          label: `Recall (${settled.length})`,
          icon: <Undo2 className={tableDropdownMenuItemIconClassName} aria-hidden />,
          disabled: settled.length === 0,
          onClick: stage("recall", settled),
        },
        {
          key: "lock",
          label: `Lock (${unlocked.length})`,
          icon: <Lock className={tableDropdownMenuItemIconClassName} aria-hidden />,
          disabled: unlocked.length === 0,
          onClick: stage("lock", unlocked),
        },
        {
          key: "unlock",
          label: `Unlock (${locked.length})`,
          icon: <LockOpen className={tableDropdownMenuItemIconClassName} aria-hidden />,
          disabled: locked.length === 0,
          onClick: stage("unlock", locked),
        },
      );
    }
    if (isEditable) {
      items.push({
        key: "remove",
        label: `Remove from run (${unlocked.length})`,
        icon: <Trash2 className={tableDropdownMenuItemIconClassName} aria-hidden />,
        disabled: unlocked.length === 0,
        onClick: stage("remove", unlocked),
      });
    }
    return items;
  };

  // Row whose "send" channel-picker modal is open (null → closed).
  const [sendTarget, setSendTarget] = useState<SendSettlementTarget | null>(null);
  const onSendSettlement = useCallback(
    (row: DriverPayrollLineRow) =>
      setSendTarget({
        dplUuid: row.uuid,
        driverUuid: row.driver_uuid,
        driverName: row.driver_name,
      }),
    [],
  );

  // The row whose statement PDF is in the viewer — the same sheet the statement
  // page opens, download included. Kept after close so the sheet's title does
  // not blank out while it animates away.
  const [pdfRow, setPdfRow] = useState<DriverPayrollLineRow | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const onViewPdf = useCallback((row: DriverPayrollLineRow) => {
    setPdfRow(row);
    setPdfOpen(true);
  }, []);
  const fetchPdf = useCallback(
    () =>
      pdfRow
        ? apDriverPayrollLinesApi.pdf(pdfRow.uuid)
        : Promise.reject(new Error("No statement selected.")),
    [pdfRow],
  );

  // Row Lock / Unlock, each confirmed — the same dialogs as the statement
  // page's "⋮" menu.
  const [lockRow, setLockRow] = useState<DriverPayrollLineRow | null>(null);
  const [unlockRow, setUnlockRow] = useState<DriverPayrollLineRow | null>(null);
  const onToggleLock = useCallback(
    (row: DriverPayrollLineRow) => (row.is_locked ? setUnlockRow(row) : setLockRow(row)),
    [],
  );
  const pendingLockUuid = lockMutation.isPending
    ? (lockMutation.variables?.dplUuid ?? null)
    : unlockMutation.isPending
      ? (unlockMutation.variables ?? null)
      : null;

  const handleLock = () => {
    if (!lockRow) return;
    lockMutation.mutate(
      { dplUuid: lockRow.uuid, data: {} },
      {
        onSuccess: () => showSuccessToast("Statement locked."),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Could not lock the statement.")),
      },
    );
    setLockRow(null);
  };

  const handleUnlock = () => {
    if (!unlockRow) return;
    unlockMutation.mutate(unlockRow.uuid, {
      onSuccess: () => showSuccessToast("Statement unlocked."),
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Could not unlock the statement.")),
    });
    setUnlockRow(null);
  };

  // The accounting-system column: there while a company has one connected, or
  // a row was synced before it was disconnected.
  const showSyncColumn = accountingSync.connected || rows.some((row) => row.accounting_sync);
  const columns = useMemo(() => {
    const all = getRunSettlementsColumns({
      onOpenSettlement,
      onOpenDriver,
      onCopyText: copyToClipboardWithToast,
      onTransitionStatus,
      onRecallStatus,
      onSendSettlement,
      onViewPdf,
      onToggleLock,
      pendingStatusUuid,
      pendingLockUuid,
      canUpdate,
    });
    // Scoped to one driver → the Driver column repeats the page's subject. Scoped
    // to a run or a driver → the page keeps its own set, without the columns the
    // company-wide Statements tab adds.
    const isScoped = Boolean(runUuid) || Boolean(driverUuid);
    const kept = all.filter(
      (column) =>
        !(driverUuid && column.id === "driver_name") &&
        !(isScoped && column.id && STATEMENTS_TAB_ONLY_COLUMN_IDS.has(column.id)),
    );
    // Where each settlement stands in the accounting system — closing the
    // row, after its figures and dates and ahead of the pinned Actions (a run's
    // page drops the dates, so the place is told by what follows it).
    return showSyncColumn
      ? withAccountingSyncColumn(kept, (row) => row.accounting_sync, { before: "actions" })
      : kept;
  }, [
    showSyncColumn,
    onOpenSettlement,
    onOpenDriver,
    onTransitionStatus,
    onRecallStatus,
    onSendSettlement,
    onViewPdf,
    onToggleLock,
    pendingStatusUuid,
    pendingLockUuid,
    canUpdate,
    driverUuid,
    runUuid,
  ]);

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

  return (
    <div
      className={
        autoHeight
          ? "flex max-h-full min-h-0 flex-col"
          : fillHeight
            ? "flex h-full min-h-0 flex-col"
            : "flex max-h-[min(640px,60vh)] min-h-[160px] flex-col"
      }
    >
      <ConfirmDialog
        open={bulk !== null}
        onOpenChange={(open) => {
          if (!open && !bulkRunning) setBulk(null);
        }}
        title={bulk ? `${BULK_COPY[bulk.kind].title.replace("?", "")} (${bulk.rows.length})?` : ""}
        description={bulk ? BULK_COPY[bulk.kind].description : undefined}
        confirmLabel={bulk ? BULK_COPY[bulk.kind].confirm : "Confirm"}
        pendingLabel={bulk ? BULK_COPY[bulk.kind].pending : undefined}
        variant={bulk?.kind === "remove" ? "destructive" : "default"}
        contentClassName="sm:max-w-sm"
        isPending={bulkRunning}
        onConfirm={() => void runBulk()}
      />

      <SendSettlementDialog target={sendTarget} onOpenChange={() => setSendTarget(null)} />
      <PdfViewerSheet
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        title={`Statement ${pdfRow?.statement_number ?? ""}`.trim()}
        description={pdfRow?.driver_name}
        fetchPdf={fetchPdf}
        downloadFileName={`settlement-${pdfRow?.statement_number?.trim() || pdfRow?.uuid || ""}`}
      />
      <LockSettlementDialog
        open={lockRow !== null}
        onOpenChange={(open) => {
          if (!open) setLockRow(null);
        }}
        onConfirm={handleLock}
        isPending={lockMutation.isPending}
      />
      <ConfirmDialog
        open={unlockRow !== null}
        onOpenChange={(open) => {
          if (!open) setUnlockRow(null);
        }}
        title="Unlock this settlement?"
        description="Lifts the freeze so its lines can be edited again. It stays as it is — nothing is recalled and no realized balance is reversed."
        confirmLabel="Unlock"
        pendingLabel="Unlocking…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={unlockMutation.isPending}
        onConfirm={handleUnlock}
      />
      <DataGridTable
        autoHeight={autoHeight}
        tableId={
          runUuid
            ? `ap-run-settlements-${runUuid}`
            : driverUuid
              ? "ap-driver-settlements"
              : "ap-statements"
        }
        emptyState={driverUuid ? "No statements for this driver." : undefined}
        toolbarVariant="bar"
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onExportAll={onExportAll}
        /* One Export on the toolbar: ticked rows export as themselves (uuids,
           no query); otherwise the list's own query. Rows are keyed by uuid,
           so a selection survives a filter change. */
        onExport={
          onExport
            ? (selected, filters, selectedRowIds) =>
                onExport(selectedRowIds ?? selected.map((row) => row.uuid), filters)
            : undefined
        }
        isExportDisabled={isExportDisabled}
        exportQuery={exportQuery}
        exportRowCount={exportRowCount}
        exportSelectionViaToolbar
        renderToolbar={hideToolbar ? () => null : undefined}
        renderToolbarLeft={
          hideToolbar
            ? undefined
            : () => (
                <div className="flex items-center gap-2">
                  {filterButton}
                  <QueryQuickFilters
                    config={queryConfig}
                    rules={rules}
                    onChange={setRules}
                    exclude={quickFilterExclude}
                  />
                </div>
              )
        }
        renderToolbarAfterSettings={toolbarAfterSettings}
        enableSelection={selectionEnabled}
        renderBulkActions={
          hasBulkActions
            ? (selected, _table, { clearSelection }) => (
                <>
                  {hasMenuActions ? (
                    <BulkActionsDropdown
                      selectedCount={selected.length}
                      onClearSelection={clearSelection}
                      customActions={bulkActionsFor(selected, clearSelection)}
                    />
                  ) : null}
                  {canSync ? (
                    <AccountingSyncBulkButton
                      onSync={() =>
                        setSyncRequest(accountingSync.forSettlements(selected, clearSelection))
                      }
                    />
                  ) : null}
                </>
              )
            : undefined
        }
        compactLayout
        flushToolbar
        estimatedRowHeight={44}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
        renderToolbarRight={
          hideToolbar
            ? undefined
            : () => (
                <SearchField
                  value={searchInput}
                  onChange={setSearchInput}
                  aria-label="Search statements"
                  className="w-[240px]"
                />
              )
        }
        renderBeforeBody={
          hideToolbar ? null : (
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load settlement lines"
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
      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}
