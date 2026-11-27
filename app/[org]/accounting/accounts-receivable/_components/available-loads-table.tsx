"use client";

import { showApiErrorToast, showErrorToast } from "@/shared/ui/toast-helpers";

import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Folder, Plus } from "lucide-react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  getArAvailableLoadColumns,
  downloadArLoadFile,
  useInfiniteArAvailableLoadsQuery,
  loadsKeys,
  LOADS_EXPORT_COLUMNS,
  LOAD_FILTER_LABELS,
  type ArAvailableLoadRow,
} from "@/features/loads";
import {
  ArBatchCreateFactorDialog,
  getArBatchNoDefaultFactorError,
  getArLoadInvoicePdf,
  useArBatchesQuery,
  useCreateArBatchMutation,
  useAttachLoadsToArBatchMutation,
} from "@/features/accounting/ar";
import { useCompanyFactorsListQuery } from "@/features/factoring-company-factors";
import { Can, PERMISSIONS } from "@/shared/rbac";
import {
  useScopeKey,
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { accountingArBatchesAvailableLoadsQueryConfig } from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";
import { PdfViewerSheet, SearchField } from "@/shared/ui";
import { EntitySelect } from "@/shared/ui/entity-select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { ButtonsGroup, ButtonsGroupItem } from "@/shared/ui/buttons-group";
import {
  QueryFilterButton,
  QueryFilterPanel,
  QueryQuickFilter,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { ArQueryErrorAlert } from "./ar-query-error-alert";

/**
 * Customer leads the quick-filter row. `query-config.quick_filters` decides the
 * order of the generated row, and it puts the pickup/delivery windows first —
 * so this one is rendered on its own ahead of them, and excluded below so it
 * cannot appear twice.
 */
const AVAILABLE_LOADS_CUSTOMER_FIELD = "broker.uuid";

/**
 * Fields this board keeps out of the generated quick-filter row.
 *
 * Eligibility is decided server-side — only a completed load can be batched —
 * so every row carries the same status and the control has nothing to choose
 * between. The picker filters the same `Load` model the loads board does, which
 * exposes the raw `status` and the derived `effective_status` separately (the
 * loads board excludes `effective_status` for its own reason, see
 * `LOADS_QUICK_FILTER_EXCLUDE`); neither earns a toolbar slot here. Both stay
 * available in the filter panel. Customer is excluded for a different reason —
 * it is pinned ahead of the row instead of being dropped.
 */
const AVAILABLE_LOADS_QUICK_FILTER_EXCLUDE = [
  "status",
  "effective_status",
  AVAILABLE_LOADS_CUSTOMER_FIELD,
];

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatMoney = (value: number): string => usdFormatter.format(value);

const getSelectedLoadsTotal = (selectedRows: ArAvailableLoadRow[]): number =>
  selectedRows.reduce((sum, row) => sum + (row.rate ?? 0), 0);

/** The create's 422 waiting on a factor pick: which loads, and the backend's sentence. */
interface PendingFactorPick {
  loadUuids: string[];
  message: string;
}

export function AvailableLoadsTable() {
  const scopeKey = useScopeKey();
  // The one company the page is scoped to, or null under several / all.
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  /*
   * A batch belongs to ONE company (all its loads must be of it — 400
   * otherwise). Under several / all companies the operator picks that company
   * here before anything can be ticked; the pick narrows this picker only and
   * never rewrites `?company=`. Under one company the pick is ignored (a stale
   * one must not outlive a header narrowing).
   */
  const [pickedCompany, setPickedCompany] = useState<string | null>(null);
  const targetCompanyUuid = useTargetCompanyUuid(singleCompanyId ? null : pickedCompany);
  const needsCompanyPick = singleCompanyId === null && targetCompanyUuid === null;
  // Selection-scoped export is intentionally absent: the Figma selection bar carries only
  // the total, "Include to batch" and "Create batch". The toolbar's download icon
  // (`onExportAll`) stays visible while rows are selected and exports the whole table.
  const { onExportAll, isExportDisabled } = useTableExport(
    EXPORT_TABLE_KEYS.loads,
    LOADS_EXPORT_COLUMNS,
  );
  const queryClient = useQueryClient();
  const attachMutation = useAttachLoadsToArBatchMutation();
  const createBatchMutation = useCreateArBatchMutation();

  // Server-side search across the endpoint's searchable fields, debounced so a
  // keystroke isn't a request.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  // ── Server-side filters (QF-20). Own URL param — the AR tabs preserve query
  // params on switch, and `filters` is already taken by the Invoices tab.
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ar-available-loads",
    accountingArBatchesAvailableLoadsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("available_filters");
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  // The batch company pins the list (second argument: it wins over a panel
  // `company.uuid` rule). Under one company the header already scopes it.
  const filters = useMemo(
    () =>
      singleCompanyId === null && targetCompanyUuid
        ? mergeFiltersJson(
            panelFilters,
            JSON.stringify({ "company.uuid": { $eq: targetCompanyUuid } }),
          )
        : panelFilters,
    [panelFilters, singleCompanyId, targetCompanyUuid],
  );
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    data: loadsData,
    isLoading: isLoadsLoading,
    isError: isLoadsError,
    error: loadsError,
    isFetching: isFetchingLoads,
    refetch: refetchLoads,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteArAvailableLoadsQuery({
    search: search || undefined,
    filters,
    sort: "created_at:desc",
    limit: 50,
  });

  const {
    data: batchesData,
    isLoading: isBatchesLoading,
    isError: isBatchesError,
    refetch: refetchBatches,
  } = useArBatchesQuery({
    limit: 100,
    sort: "created_at:desc",
  });

  const rows = loadsData?.rows ?? [];
  const batches = useMemo(() => batchesData?.items ?? [], [batchesData?.items]);
  // Only the batch company's pending batches can take these loads (one company per batch).
  const pendingBatches = useMemo(
    () =>
      batches.filter(
        (batch) =>
          batch.status === "pending" &&
          (targetCompanyUuid === null ||
            batch.company?.uuid?.toLowerCase() === targetCompanyUuid.toLowerCase()),
      ),
    [batches, targetCompanyUuid],
  );
  const { onOpenLoad, invoicePageHref } = useEntityDetailUrlOpeners();

  /** Row whose invoice PDF is on screen; `null` closes the viewer. */
  const [invoicePdfRow, setInvoicePdfRow] = useState<ArAvailableLoadRow | null>(null);
  /* Keyed on the load uuid so the viewer's fetch effect doesn't re-run on every
     render — an unstable fetcher would re-render the PDF endlessly. */
  const invoicePdfLoadUuid = invoicePdfRow?.uuid ?? null;
  const fetchInvoicePdf = useCallback(
    () =>
      invoicePdfLoadUuid
        ? getArLoadInvoicePdf(invoicePdfLoadUuid)
        : Promise.reject(new Error("No load selected.")),
    [invoicePdfLoadUuid],
  );

  // The picker's own column set — the endpoint's lean schema carries no trip,
  // so the loads-table columns (truck, trailer, miles) have nothing to render.
  const columns = useMemo(
    () =>
      getArAvailableLoadColumns({
        onOpenLoad,
        onDownloadFile: downloadArLoadFile,
        invoiceHref: invoicePageHref,
        onViewInvoicePdf: setInvoicePdfRow,
      }),
    [onOpenLoad, invoicePageHref],
  );

  const handleAttachToBatch = useCallback(
    async (batchUuid: string, selectedRows: ArAvailableLoadRow[]) => {
      const loadUuids = Array.from(new Set(selectedRows.map((row) => row.uuid).filter(Boolean)));

      if (!loadUuids.length) {
        showErrorToast("Select at least one load");
        return;
      }

      try {
        await attachMutation.mutateAsync({
          batchUuid,
          data: { load_uuids: loadUuids },
        });
        toast.success(`${loadUuids.length} load${loadUuids.length > 1 ? "s" : ""} added to batch`);
        await queryClient.invalidateQueries({
          queryKey: loadsKeys.arAvailableAll(scopeKey),
        });
      } catch (error) {
        // Reported by the interceptor / MutationCache — only the toast is decided here (F050).
        showApiErrorToast(error, "Failed to add loads to batch");
      }
    },
    [attachMutation, scopeKey, queryClient],
  );

  /** Loads whose create was refused for want of a factor — drives the factor dialog. */
  const [pendingFactorPick, setPendingFactorPick] = useState<PendingFactorPick | null>(null);
  // The org-wide factors list — fetched only once the dialog is needed.
  const factorsQuery = useCompanyFactorsListQuery({ enabled: pendingFactorPick !== null });
  const factorOptions = useMemo(
    () => (factorsQuery.data?.items ?? []).map((f) => ({ uuid: f.uuid, label: f.name })),
    [factorsQuery.data?.items],
  );

  /**
   * Create a batch from the checked loads.
   *
   * An AR batch always bills through a factor. `company_factor_uuid` is
   * **omitted** on the first attempt — absent means the loads' company's own
   * default factor — and never sent as `null` (the backend refuses that too).
   * A company with no default answers a final 422; that opens the factor
   * dialog, and the pick is sent as the uuid on the retry.
   */
  const createBatchFromLoads = useCallback(
    async (loadUuids: string[], companyFactorUuid?: string) => {
      try {
        const created = await createBatchMutation.mutateAsync(
          withCompanyUuid(
            {
              load_uuids: loadUuids,
              ...(companyFactorUuid ? { company_factor_uuid: companyFactorUuid } : {}),
            },
            targetCompanyUuid,
            singleCompanyId,
          ),
        );
        setPendingFactorPick(null);
        toast.success(
          `Batch ${created.reference_number ?? "created"} from ${loadUuids.length} load${loadUuids.length > 1 ? "s" : ""}`,
        );
        await queryClient.invalidateQueries({
          queryKey: loadsKeys.arAvailableAll(scopeKey),
        });
      } catch (error) {
        const noDefaultFactor = getArBatchNoDefaultFactorError(error);
        if (noDefaultFactor !== null && !companyFactorUuid) {
          setPendingFactorPick({ loadUuids, message: noDefaultFactor });
          return;
        }
        // 404 "Company factor not found.", the one-company 400s and the rest:
        // the toast says what the backend said.
        showApiErrorToast(error, "Failed to create batch");
      }
    },
    [createBatchMutation, scopeKey, queryClient, targetCompanyUuid, singleCompanyId],
  );

  const handleCreateBatchFromSelection = useCallback(
    async (selectedRows: ArAvailableLoadRow[]) => {
      const loadUuids = Array.from(new Set(selectedRows.map((row) => row.uuid).filter(Boolean)));

      if (!loadUuids.length) {
        showErrorToast("Select at least one load");
        return;
      }

      await createBatchFromLoads(loadUuids);
    },
    [createBatchFromLoads],
  );

  return (
    <section className="flex h-full min-h-0 flex-1 flex-col overflow-hidden py-2">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {isLoadsError ? (
          <ArQueryErrorAlert
            error={loadsError}
            isFetching={isFetchingLoads}
            fallbackMessage="Failed to load available loads"
            onRetry={() => {
              void refetchLoads();
            }}
          />
        ) : (
          <DataGridTable
            // Remounted per batch company: ticks (and the header's select-all) made for
            // one company must not carry over to the next one's loads.
            key={targetCompanyUuid ?? "no-company"}
            tableId="ar-batches-available-loads-table"
            columns={columns}
            data={rows}
            getRowId={(row) => row.id}
            isLoading={isLoadsLoading}
            fetchNextPage={() => void fetchNextPage()}
            hasNextPage={Boolean(hasNextPage)}
            isFetchingNextPage={isFetchingNextPage}
            enableSelection={!needsCompanyPick}
            onExportAll={onExportAll}
            isExportDisabled={isExportDisabled}
            renderToolbarLeft={() => (
              <div className="flex items-center gap-2">
                {singleCompanyId === null ? (
                  <EntitySelect
                    entityType="company"
                    value={targetCompanyUuid}
                    onChange={setPickedCompany}
                    params={{ only: selectedCompanyUuids ?? undefined }}
                    placeholder="Pick the batch company"
                    className="w-[220px]"
                  />
                ) : null}
                <QueryQuickFilter
                  config={queryConfig}
                  field={AVAILABLE_LOADS_CUSTOMER_FIELD}
                  rules={rules}
                  onChange={setRules}
                />
                <QueryQuickFilters
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  labels={LOAD_FILTER_LABELS}
                  exclude={AVAILABLE_LOADS_QUICK_FILTER_EXCLUDE}
                />
              </div>
            )}
            renderToolbarRight={() => (
              <SearchField
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search loads..."
                aria-label="Search completed loads"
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
                className="size-9 shadow-none"
              />
            }
            renderBeforeBody={
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                labels={LOAD_FILTER_LABELS}
                open={filtersOpen}
              />
            }
            renderBulkActions={(selectedRows) => {
              const selectedTotal = getSelectedLoadsTotal(selectedRows);
              const actionBusy =
                isBatchesLoading || attachMutation.isPending || createBatchMutation.isPending;

              return (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-9 shrink-0 items-center rounded-[10px] border border-line bg-surface-secondary px-3 text-sm font-medium text-label">
                    {formatMoney(selectedTotal)}
                  </span>

                  <ButtonsGroup className="bg-surface-secondary">
                    <Can permission={PERMISSIONS.AR_BATCH_UPDATE}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <ButtonsGroupItem
                            className="w-auto gap-1.5 bg-surface-secondary px-4 text-sm font-medium hover:bg-surface"
                            disabled={actionBusy}
                          >
                            <Folder aria-hidden />
                            {attachMutation.isPending ? "Processing…" : "Include to batch"}
                          </ButtonsGroupItem>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-80">
                          <DropdownMenuLabel className="uppercase">
                            Add to Existing Batch
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {isBatchesLoading ? (
                            <DropdownMenuItem disabled>Loading batches...</DropdownMenuItem>
                          ) : isBatchesError ? (
                            <DropdownMenuItem
                              onSelect={(event) => {
                                event.preventDefault();
                                void refetchBatches();
                              }}
                            >
                              Retry loading batches
                            </DropdownMenuItem>
                          ) : !pendingBatches.length ? (
                            <DropdownMenuItem disabled>No pending batches found</DropdownMenuItem>
                          ) : (
                            pendingBatches.map((batch) => (
                              <DropdownMenuItem
                                key={batch.uuid}
                                disabled={actionBusy}
                                onSelect={(event) => {
                                  event.preventDefault();
                                  void handleAttachToBatch(batch.uuid, selectedRows);
                                }}
                              >
                                <div className="flex w-full items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-foreground">
                                      {batch.reference_number ?? "Untitled batch"}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {batch.load_count} invoices
                                    </p>
                                  </div>
                                  <span className="shrink-0 text-sm font-medium text-foreground">
                                    {formatMoney(Number(batch.total_amount) || 0)}
                                  </span>
                                </div>
                              </DropdownMenuItem>
                            ))
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </Can>

                    <Can permission={PERMISSIONS.AR_BATCH_CREATE}>
                      <ButtonsGroupItem
                        className="w-auto gap-1.5 bg-surface-secondary px-4 text-sm font-medium hover:bg-surface"
                        disabled={actionBusy}
                        onClick={() => void handleCreateBatchFromSelection(selectedRows)}
                      >
                        <Plus aria-hidden />
                        {createBatchMutation.isPending ? "Creating…" : "Create batch"}
                      </ButtonsGroupItem>
                    </Can>
                  </ButtonsGroup>
                </div>
              );
            }}
            toolbarVariant="bar"
            compactLayout
          />
        )}
      </div>
      <ArBatchCreateFactorDialog
        open={pendingFactorPick !== null}
        onOpenChange={(open) => {
          if (!open) setPendingFactorPick(null);
        }}
        factorOptions={factorOptions}
        isLoadingFactors={factorsQuery.isLoading}
        targetCompanyUuid={targetCompanyUuid}
        description={pendingFactorPick?.message}
        isSubmitting={createBatchMutation.isPending}
        onSubmit={(companyFactorUuid) => {
          if (pendingFactorPick) {
            void createBatchFromLoads(pendingFactorPick.loadUuids, companyFactorUuid);
          }
        }}
      />
      <PdfViewerSheet
        open={invoicePdfRow !== null}
        onOpenChange={(open) => {
          if (!open) setInvoicePdfRow(null);
        }}
        title={`Invoice ${invoicePdfRow?.invoiceNumber?.trim() || invoicePdfRow?.internalId?.trim() || ""}`.trim()}
        description={
          invoicePdfRow?.loadNumber
            ? `Load ${invoicePdfRow.loadNumber}`
            : "Rendered from the load's current charges."
        }
        downloadFileName={`invoice-${invoicePdfRow?.invoiceNumber?.trim() || invoicePdfRow?.loadNumber?.trim() || invoicePdfRow?.uuid}`}
        fetchPdf={fetchInvoicePdf}
      />
    </section>
  );
}
