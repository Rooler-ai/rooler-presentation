"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { accountingArInvoicesInvoicesQueryConfig } from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";
import type { ArInvoiceRead, ExportQuery } from "@/shared/api/generated/models";
import { PdfViewerSheet, SearchField, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  supportsFilter,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { getArLoadInvoicePdf } from "../api/load-invoice-pdf";
import { useArInvoiceListAccountingSync } from "../hooks/use-ar-accounting-sync";
import { useInfiniteArInvoicesQuery } from "../hooks/use-ar-invoices-query";
import { getArInvoiceColumns } from "./ar-invoice-columns";

/** Querykit path for the invoice → broker relation, used to scope by `brokerUuid`. */
const AR_INVOICE_BROKER_FILTER_FIELD = "load.broker.uuid";

/**
 * `query-config.quick_filters` the toolbar leaves out. The created date stays
 * in the filter panel.
 */
const AR_INVOICE_QUICK_FILTER_EXCLUDE = ["created_at"];

/** Inline "request failed + retry" banner — same shell as the AR page's other tables. */
function ArInvoicesErrorAlert({
  error,
  isFetching,
  onRetry,
}: {
  error: unknown;
  isFetching: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-destructive">{getApiErrorMessage(error, "Failed to load invoices")}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isFetching}>
        {isFetching ? "Retrying..." : "Retry"}
      </Button>
    </div>
  );
}

/** The list's only order — newest first; the export repeats it. */
const AR_INVOICES_LIST_SORT = "created_at:desc";

export interface ArInvoicesTableProps {
  /** Scope to one broker's invoices (the broker detail page's Accounting tab). */
  brokerUuid?: string;
  /**
   * Drop the toolbar's filters, export and selection, for hosts that
   * embed the list as one titled section (the broker detail page) where the
   * section heading already names it and the page owns the filtering.
   *
   * The table-settings gear stays: which columns are shown, in what order and
   * at what density is a per-viewer choice, and an embedded table is no less
   * in need of it — the AR invoice list is wide enough that the columns a
   * broker's page should show are rarely the default ones.
   */
  hideToolbar?: boolean;
  /**
   * Heading rendered in the toolbar bar's left slot, beside the settings gear
   * — for a `hideToolbar` host that shows the list as a titled section. The
   * title belongs IN the bar rather than above it: a separate heading row
   * leaves the gear stranded on a 60px line of its own.
   */
  title?: string;
  /**
   * URL param the filter panel reads its rules from. Give each embedded table
   * a distinct key so a stale `?filters=` can't silently narrow all of them.
   * Omit to keep the page-wide default (`"filters"` — the Aging tab's
   * drill-down into the unscoped Invoices tab relies on that default).
   */
  filtersParamKey?: string;
  /**
   * Wire the toolbar's "Export" button. Supplied by the app layer via
   * `useTableExport` so this feature doesn't import the data-export feature
   * directly (features may not cross-import — same reason `BrokersTable`
   * takes these as props instead of calling the hook itself).
   */
  /**
   * Export the checked invoices — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (scope + panel filters, search, sort) so
   * the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
  /** Open the batch behind a row's Batch number. Omit and it reads as text. */
  onOpenBatch?: (batchUuid: string) => void;
}

/**
 * Invoices tab — every invoice line in the company, across every batch
 * (`GET /accounting/ar/invoices`), or (`brokerUuid` set) just that broker's —
 * same `supportsFilter` / `mergeFiltersJson` / gated-`enabled` recipe as
 * `TollsTable`'s `deviceUuid` scoping. The rows are the same `ArInvoiceRead`
 * the batch panel shows, so the columns come from `getArInvoiceColumns`
 * rather than a second definition that would drift from it.
 */
export function ArInvoicesTable({
  brokerUuid,
  hideToolbar = false,
  title,
  filtersParamKey,
  onExport,
  onExportAll,
  isExportDisabled,
  onOpenBatch,
}: ArInvoicesTableProps = {}) {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig("ar-invoices", () =>
    accountingArInvoicesInvoicesQueryConfig(),
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // Scoped mode: confirm the endpoint filters on `load.broker.uuid` before
  // asking, then fold that clause into whatever the panel already narrowed
  // by — a scoped table must never fall back to listing every broker's rows.
  const scoped = Boolean(brokerUuid);
  const canFilterByBroker = scoped
    ? supportsFilter(queryConfig, AR_INVOICE_BROKER_FILTER_FIELD, "$eq")
    : false;
  const scopeFilter =
    brokerUuid && canFilterByBroker
      ? JSON.stringify({ [AR_INVOICE_BROKER_FILTER_FIELD]: { $eq: brokerUuid } })
      : undefined;
  const filters = scoped ? mergeFiltersJson(scopeFilter, panelFilters) : panelFilters;

  // Text search (invoice number, load number, internal id, broker name),
  // debounced before it hits the server. Only a toolbar that draws the box
  // contributes one.
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput.trim());
  const search = !hideToolbar && debouncedSearch ? debouncedSearch : undefined;

  // Checked invoices go to the accounting system through the sync dialog — in
  // a host that draws the toolbar (an embedded table has no selection at all).
  const accountingSync = useArInvoiceListAccountingSync();
  const canSyncInvoices = accountingSync.offered && !hideToolbar;
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  const {
    rows,
    total,
    data: listData,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteArInvoicesQuery({
    filters,
    search,
    sort: AR_INVOICES_LIST_SORT,
    limit: 50,
    // Hold the request while scoped until the config confirms the scope path
    // is filterable — otherwise keep it off entirely rather than list every
    // broker's invoices as one's.
    enabled: !scoped || canFilterByBroker,
  });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the invoices on screen — a broker scope is a filter
     clause on this one endpoint, so it travels too. Once the user narrows the
     board (panel filters or search) the Export button and dialog say how many
     rows the file will hold — the server total, `null` while it loads. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: search ?? null, sort: AR_INVOICES_LIST_SORT }),
    [filters, search],
  );
  const isNarrowedByUser = rules.length > 0 || Boolean(search);
  const exportRowCount = isNarrowedByUser ? (listData ? total : null) : undefined;

  const { onOpenLoad, invoicePageHref } = useEntityDetailUrlOpeners();

  /** Row whose invoice PDF is on screen; `null` closes the sheet. */
  const [invoicePdfLoad, setInvoicePdfLoad] = useState<ArInvoiceRead | null>(null);
  // Keyed on the row's load uuid so the sheet's fetch effect doesn't re-run on
  // every parent render — an unstable fetcher would re-render the PDF endlessly.
  const invoicePdfLoadUuid = invoicePdfLoad?.load.uuid ?? null;
  const fetchInvoicePdf = useCallback(
    () =>
      invoicePdfLoadUuid
        ? getArLoadInvoicePdf(invoicePdfLoadUuid)
        : Promise.reject(new Error("No load selected.")),
    [invoicePdfLoadUuid],
  );

  // The Company column joins only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  // The accounting-system column: there while a company has one connected, or
  // a row was synced before it was disconnected.
  const showSyncColumn = accountingSync.connected || rows.some((row) => row.accounting_sync);
  const columns = useMemo(() => {
    const all = getArInvoiceColumns({
      onOpenLoad,
      invoiceHref: invoicePageHref,
      onOpenBatch,
      onViewInvoicePdf: setInvoicePdfLoad,
      showCompany,
    });
    // Every row is this broker's — the column that names it would just
    // repeat one value.
    const kept = brokerUuid ? all.filter((column) => column.id !== "broker") : all;
    // Where each invoice stands in the accounting system.
    return showSyncColumn
      ? withAccountingSyncColumn(kept, (row) => row.accounting_sync, {
          after: "load_invoice_status",
        })
      : kept;
  }, [onOpenLoad, invoicePageHref, onOpenBatch, brokerUuid, showCompany, showSyncColumn]);

  // An embedded host's heading lives in the grid's toolbar, which the two
  // states below never render — carry it into them so a failed or unsupported
  // section is still named rather than an anonymous block of text.
  const heading = title ? <h2 className="text-lg/6 font-semibold text-label">{title}</h2> : null;
  const withHeading = (body: ReactNode) =>
    heading ? (
      <div className="flex flex-col gap-2 pt-3">
        {heading}
        {body}
      </div>
    ) : (
      body
    );

  if (scoped && !isConfigLoading && !canFilterByBroker) {
    return withHeading(
      <p className="py-6 text-center text-sm text-muted-foreground">
        Invoices cannot be listed per broker yet.
      </p>,
    );
  }

  if (isError) {
    return withHeading(
      <ArInvoicesErrorAlert
        error={error}
        isFetching={isFetching}
        onRetry={() => {
          void refetch();
        }}
      />,
    );
  }

  return (
    <>
      <DataGridTable
        tableId={brokerUuid ? "ar-invoices-table-broker" : "ar-invoices-table"}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading || (scoped && isConfigLoading)}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        emptyState={brokerUuid ? "No invoices for this broker." : undefined}
        // Embedded on the broker detail page, the design shows a bare table —
        // no toolbar, so no selection/export affordance either.
        enableSelection={!hideToolbar}
        // Rows are keyed by uuid (`getRowId`), so a selection survives a filter
        // change and the ids the grid hands back are the uuids.
        onExport={
          !hideToolbar && onExport
            ? (selected, exportFilters, selectedRowIds) =>
                onExport(selectedRowIds ?? selected.map((row) => row.uuid), exportFilters)
            : undefined
        }
        onExportAll={hideToolbar ? undefined : onExportAll}
        isExportDisabled={isExportDisabled}
        exportQuery={exportQuery}
        exportRowCount={exportRowCount}
        exportSelectionViaToolbar
        // The checked rows' own bar — the export stays on the toolbar button.
        renderBulkActions={
          canSyncInvoices
            ? (selected, _table, { clearSelection }) => (
                <AccountingSyncBulkButton
                  onSync={() =>
                    setSyncRequest(accountingSync.forInvoices(selected, clearSelection))
                  }
                />
              )
            : undefined
        }
        renderToolbarLeft={
          hideToolbar
            ? heading
              ? () => heading
              : undefined
            : () => (
                <div className="flex items-center gap-2">
                  {/* No default title: the page's tab strip already names the list. */}
                  {heading}
                  <QueryFilterButton
                    config={queryConfig}
                    isLoading={isConfigLoading}
                    activeCount={activeFieldCount(rules)}
                    open={filtersOpen}
                    onOpenChange={setFiltersOpen}
                    className="size-9 shadow-none"
                  />
                  <QueryQuickFilters
                    config={queryConfig}
                    rules={rules}
                    onChange={setRules}
                    exclude={AR_INVOICE_QUICK_FILTER_EXCLUDE}
                  />
                </div>
              )
        }
        renderToolbarRight={
          hideToolbar
            ? undefined
            : () => (
                <SearchField
                  value={searchInput}
                  onChange={setSearchInput}
                  aria-label="Search invoices"
                  className="w-[240px]"
                />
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
        toolbarVariant="bar"
        // Embedded: the host card already carries the page padding, so the
        // bar drops its own inset and the title/gear line up with the grid.
        flushToolbar={hideToolbar}
        compactLayout
      />
      <PdfViewerSheet
        open={invoicePdfLoad !== null}
        onOpenChange={(open) => {
          if (!open) setInvoicePdfLoad(null);
        }}
        title={`Invoice ${invoicePdfLoad?.invoice_number?.trim() || invoicePdfLoad?.load.internal_id?.trim() || ""}`.trim()}
        description={
          invoicePdfLoad?.load.load_number
            ? `Load ${invoicePdfLoad.load.load_number}`
            : "Rendered from the load's current charges."
        }
        downloadFileName={`invoice-${invoicePdfLoad?.invoice_number?.trim() || invoicePdfLoad?.load.load_number?.trim() || invoicePdfLoad?.load.uuid}`}
        fetchPdf={fetchInvoicePdf}
      />
      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </>
  );
}
