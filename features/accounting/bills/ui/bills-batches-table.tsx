"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncSummaryColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { cn } from "@/shared/lib/cn";
import { useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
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
import { BillsBatchStatus } from "@/shared/api/generated/models";
import { accountingBillsBatchesQueryConfig } from "@/shared/api/generated/accounting-—-bills-batches/accounting-—-bills-batches";

import { useBillsAccountingSync } from "../hooks/use-bills-accounting-sync";
import { useInfiniteBillsBatchesQuery } from "../hooks/use-bills-batches-query";
import { BILLS_BATCH_STATUS_CONFIG } from "../model/status-config";
import { getBillsBatchColumns } from "./bills-batches-columns";

/**
 * A field this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's own quick status scope already drives it.
 * Two controls over one filter contradict each other; it stays available in
 * the panel.
 */
const BILLS_BATCHES_QUICK_FILTER_EXCLUDE = ["status"];
const STATUS_FILTER_ALL = "all";

/** Querykit path for the batch → vendor relation, used to scope by `vendorUuid`. */
const BILLS_BATCH_VENDOR_FILTER_FIELD = "vendor.uuid";

export interface BillsBatchesTableProps {
  /** Navigate to a batch detail route. */
  onOpenBatch: (batchUuid: string) => void;
  /** Scope to one vendor's bill batches (the vendor detail page's Accounting tab). */
  vendorUuid?: string;
  /**
   * Drop the toolbar's status select, filters and "New batch", for
   * hosts that embed the list as one titled section (the vendor detail page).
   * A batch now spans several vendors (it opens a period, not one vendor's
   * row), so "create a batch" has no place on a single vendor's page either.
   *
   * The table-settings gear stays: which columns are shown, in what order and
   * at what density is a per-viewer choice, and an embedded table is no less
   * in need of it.
   */
  hideToolbar?: boolean;
  /**
   * URL param the filter panel reads its rules from. Give each embedded table
   * a distinct key so a stale `?filters=` can't silently narrow all of them.
   * Omit to keep the page-wide default (`"filters"`).
   */
  filtersParamKey?: string;
  /**
   * Heading rendered in the toolbar bar's left slot, beside the settings gear
   * — for a `hideToolbar` host that shows the list as a titled section (the
   * vendor detail page's "Bills", Figma 4065:89207). Same contract as
   * `ArInvoicesTable`'s `title`.
   */
  title?: string;
  /**
   * Size the grid to its rows instead of filling the host's height — it still
   * scrolls once the rows outgrow a host that caps it. Same contract as
   * `WorkOrdersTable`'s `autoHeight`.
   */
  autoHeight?: boolean;
}

/** Bills landing table (Figma 918:35820): one row per batch; the quick status
 * select (or a Status rule in the filter panel) narrows scope.
 * `vendorUuid` scopes the list to one vendor's batches — same `supportsFilter`
 * / `mergeFiltersJson` / gated-`enabled` recipe as `TollsTable`/`ArInvoicesTable`. */
export function BillsBatchesTable({
  onOpenBatch,
  vendorUuid,
  hideToolbar = false,
  filtersParamKey,
  title,
  autoHeight = false,
}: BillsBatchesTableProps) {
  const router = useScopedRouter();
  const canCreate = useCan(PERMISSIONS.BILLS_CREATE);
  const [status, setStatus] = useState<string>(STATUS_FILTER_ALL);
  // Checked batches go to the accounting system as the bills they hold. The
  // checkboxes are there only while that action is — they feed nothing else —
  // and not in a host that embeds the list without its toolbar.
  const accountingSync = useBillsAccountingSync();
  const canSyncBatches = accountingSync.offered && !hideToolbar;
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "bills-batches",
    accountingBillsBatchesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // Scoped mode: confirm the endpoint filters on `vendor.uuid` before asking,
  // then fold that clause into whatever the panel already narrowed by — a
  // scoped table must never fall back to listing every vendor's batches.
  const scoped = Boolean(vendorUuid);
  const canFilterByVendor = scoped
    ? supportsFilter(queryConfig, BILLS_BATCH_VENDOR_FILTER_FIELD, "$eq")
    : false;
  const scopeFilter =
    vendorUuid && canFilterByVendor
      ? JSON.stringify({ [BILLS_BATCH_VENDOR_FILTER_FIELD]: { $eq: vendorUuid } })
      : undefined;
  const filters = scoped ? mergeFiltersJson(scopeFilter, panelFilters) : panelFilters;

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
  } = useInfiniteBillsBatchesQuery({
    status: status === STATUS_FILTER_ALL ? undefined : (status as BillsBatchStatus),
    filters,
    // Hold the request while scoped until the config confirms the scope path
    // is filterable — otherwise keep it off entirely rather than list every
    // vendor's batches as one's.
    enabled: !scoped || canFilterByVendor,
  });

  // The Company column joins only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  // How many of each batch's bills are in the accounting system.
  const showSyncColumn =
    accountingSync.connected ||
    rows.some(
      (row) =>
        (row.accountingSyncSummary?.synced ?? 0) + (row.accountingSyncSummary?.failed ?? 0) > 0,
    );
  const syncSystemName = accountingSync.systemName;
  const columns = useMemo(() => {
    const base = getBillsBatchColumns({ onOpenBatch, showCompany });
    return showSyncColumn
      ? withAccountingSyncSummaryColumn(base, (row) => row.accountingSyncSummary, {
          systemName: syncSystemName,
          after: "status",
        })
      : base;
  }, [onOpenBatch, showCompany, showSyncColumn, syncSystemName]);

  if (scoped && !isConfigLoading && !canFilterByVendor) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Bill batches cannot be listed per vendor yet.
      </p>
    );
  }

  return (
    <div className={cn("flex min-h-0 w-full flex-col", autoHeight ? "max-h-full" : "h-full")}>
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load bill batches"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <DataGridTable
        tableId={vendorUuid ? "bills-batches-table-vendor" : "bills-batches-table"}
        autoHeight={autoHeight}
        flushToolbar
        toolbarVariant="bar"
        compactLayout
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        enableUserColumnPinLeft
        isLoading={isLoading || (scoped && isConfigLoading)}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onRowClick={(row) => onOpenBatch(row.uuid)}
        enableSelection={canSyncBatches}
        renderBulkActions={
          canSyncBatches
            ? (selected, _table, { clearSelection }) => (
                <AccountingSyncBulkButton
                  onSync={() => setSyncRequest(accountingSync.forBatches(selected, clearSelection))}
                />
              )
            : undefined
        }
        emptyState={vendorUuid ? "No bill batches for this vendor." : undefined}
        renderToolbarRight={
          hideToolbar
            ? undefined
            : () => (
                // Quick status scope in the right cluster (Figma 918:35832).
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-9 w-[220px] rounded-[10px] border-line shadow-none">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={STATUS_FILTER_ALL}>All statuses</SelectItem>
                    {Object.values(BillsBatchStatus).map((s) => (
                      <SelectItem key={s} value={s}>
                        {BILLS_BATCH_STATUS_CONFIG[s].label}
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
            ? title
              ? () => <h2 className="text-lg/6 font-semibold text-label">{title}</h2>
              : undefined
            : () => (
                <QueryQuickFilters
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  exclude={BILLS_BATCHES_QUICK_FILTER_EXCLUDE}
                />
              )
        }
        renderToolbarEnd={
          hideToolbar ? undefined : (
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className="size-9 shadow-none"
            />
          )
        }
        renderToolbarAfterSettings={
          hideToolbar || !canCreate ? undefined : (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => router.push("/accounting/bills/new")}
            >
              <Plus className="mr-1.5 size-4" />
              New batch
            </Button>
          )
        }
        renderBeforeBody={
          hideToolbar ? undefined : (
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          )
        }
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}

export default React.memo(BillsBatchesTable);
