"use client";

import { useMemo, useState } from "react";

import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { accountingArInvoicesInvoicesQueryConfig } from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";
import type { ArReconciliationDetailRead } from "@/shared/api/generated/models";
import {
  companyUuidToSend,
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
} from "@/shared/tenancy";
import { SearchField, toolbarIconButtonClass } from "@/shared/ui";
import { EntitySelect } from "@/shared/ui/entity-select";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
  type QueryConfig,
} from "@/shared/ui/query-filters";

import { useInfiniteArInvoicesQuery } from "../hooks/use-ar-invoices-query";
import {
  openInvoicesFilter,
  pendingSelectionForCompany,
  type ArReconciliationInvoiceSelection,
  type PendingReconciliationSelection,
} from "../model/reconciliation-invoice-selection";
import { getArInvoiceColumns } from "./ar-invoice-columns";
import { ArReconciliationAddFileDialog } from "./ar-reconciliation-add-file-dialog";

/** Its own URL key — the AR page's Invoices tab reads the page-wide `filters`. */
const PICKER_FILTERS_PARAM = "invoice_filters";

/** Owned by the open-invoices scope; a panel rule on them would be overridden, so they aren't offered. */
const SCOPED_FIELDS = ["load_invoice_status", "company.uuid"];

/** Newest first, like the Invoices tab. */
const PICKER_SORT = "created_at:desc";

const panelFieldsWithoutScope = (config: QueryConfig | undefined): string[] | undefined => {
  if (!config) return undefined;
  const fields = new Set([...(config.order ?? []), ...Object.keys(config.filterable ?? {})]);
  for (const field of SCOPED_FIELDS) fields.delete(field);
  return [...fields];
};

export interface ArReconciliationCreateViewProps {
  onBack: () => void;
  /** The draft exists with its report read — the caller takes the user to it. */
  onCreated: (run: ArReconciliationDetailRead) => void;
}

/**
 * "New reconciliation" (Figma 4602:70847): the open invoices — out and still owed —
 * with a checkbox each. "Next" takes the ticked ones, or every invoice the list matches
 * when the header checkbox is on, and opens "Add file" for the payer's report; the draft
 * run is created there. Nothing about any invoice changes until the run is posted.
 *
 * A run is one company's: under several / all companies the run's company is picked
 * first (the grid lists nothing until then) and pins the list; under one company the
 * header already scopes it. The pick never rewrites `?company=`.
 */
export function ArReconciliationCreateView({ onBack, onCreated }: ArReconciliationCreateViewProps) {
  // The permission the backend checks on `POST /reconciliations`.
  const canCreate = useCan(PERMISSIONS.AR_BATCH_UPDATE);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig("ar-invoices", () =>
    accountingArInvoicesInvoicesQueryConfig(),
  );
  const { rules, setRules } = useUrlFilterRules(PICKER_FILTERS_PARAM);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const panelFields = useMemo(() => panelFieldsWithoutScope(queryConfig), [queryConfig]);

  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const [pickedCompany, setPickedCompany] = useState<string | null>(null);
  // Under one company a stale pick must not outlive a header narrowing.
  const targetCompanyUuid = useTargetCompanyUuid(singleCompanyId ? null : pickedCompany);
  const needsCompanyPick = singleCompanyId === null && targetCompanyUuid === null;
  // Pinned only when the header does not already scope the list to that company.
  const pinnedCompany = singleCompanyId === null ? targetCompanyUuid : null;

  // One string for the list and for select-all: the server resolves select-all by
  // re-running this exact query, so the two must match. The scope goes last so it wins.
  const filters = useMemo(
    () => mergeFiltersJson(panelFilters, openInvoicesFilter(pinnedCompany)),
    [panelFilters, pinnedCompany],
  );

  // Invoice number, load number, internal id, broker name — debounced.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim()) || undefined;

  const invoices = useInfiniteArInvoicesQuery({
    filters,
    search,
    sort: PICKER_SORT,
    limit: 50,
    enabled: !needsCompanyPick,
  });

  const { onOpenLoad, invoicePageHref } = useEntityDetailUrlOpeners();
  // The Invoices tab's columns, so a row reads the same in both places. The PDF button
  // is dropped: this page mounts no viewer for it.
  const columns = useMemo(
    () =>
      getArInvoiceColumns({ onOpenLoad, invoiceHref: invoicePageHref }).filter(
        (column) => column.id !== "invoice_pdf",
      ),
    [onOpenLoad, invoicePageHref],
  );

  // "Next" only freezes the pick and asks for the payer's report; the run is created by
  // the modal's own "Save", so backing out of it leaves nothing behind. The pick is
  // stamped with the run's company and dropped once that company changes.
  const [pending, setPending] = useState<PendingReconciliationSelection | null>(null);
  const pendingSelection = pendingSelectionForCompany(pending, targetCompanyUuid);
  const [addFileOpen, setAddFileOpen] = useState(false);

  // Always visible on the right (Figma: disabled until something is ticked), so the
  // toolbar never swaps to a bulk-actions bar.
  const renderNextButton = (selection: ArReconciliationInvoiceSelection) => {
    if (!canCreate) return null;
    const isEmpty = !selection.allMatching && selection.invoiceUuids.length === 0;
    return (
      <Button
        className="h-9 min-w-20 rounded-[10px] px-4 shadow-none"
        disabled={isEmpty}
        onClick={() => {
          setPending({ companyUuid: targetCompanyUuid, selection });
          setAddFileOpen(true);
        }}
      >
        Next
      </Button>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPageHeader title="New reconciliation" onBack={onBack} />

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <QueryFilterError
          isError={invoices.isError}
          error={invoices.error}
          fallback="Failed to load invoices"
          onRetry={() => void invoices.refetch()}
          isRetrying={invoices.isFetching}
        />
        <DataGridTable
          // Remounted per run company: ticks (and the header's select-all) made for one
          // company must not carry over to the next one's invoices.
          key={targetCompanyUuid ?? "no-company"}
          tableId="ar-reconciliation-invoice-picker"
          columns={columns}
          data={invoices.rows}
          // A row is an invoice: its uuid is exactly what `invoice_uuids` takes.
          getRowId={(row) => row.uuid}
          isLoading={invoices.isLoading}
          fetchNextPage={() => void invoices.fetchNextPage()}
          hasNextPage={Boolean(invoices.hasNextPage)}
          isFetchingNextPage={invoices.isFetchingNextPage}
          emptyState={needsCompanyPick ? "Pick the run's company first." : "No open invoices."}
          enableSelection={!needsCompanyPick}
          disableBulkActionsBar
          renderToolbarLeft={
            singleCompanyId === null
              ? () => (
                  <EntitySelect
                    entityType="company"
                    value={targetCompanyUuid}
                    onChange={setPickedCompany}
                    params={{ only: selectedCompanyUuids ?? undefined }}
                    placeholder="Pick the run's company"
                    className="w-[220px]"
                  />
                )
              : undefined
          }
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search invoices"
              className="w-[220px]"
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
              fields={panelFields}
              open={filtersOpen}
            />
          }
          renderToolbarAfterSettings={(table) =>
            renderNextButton({
              invoiceUuids: table
                .getFilteredSelectedRowModel()
                .rows.map((row) => row.original.uuid),
              // The header checkbox on a paged grid means "every matching invoice, pages
              // not loaded yet included". The grid drops the flag the moment a row is
              // unticked, and the run falls back to exactly the ticked invoices.
              allMatching: Boolean(table.options.meta?.selectionIncludesFutureFetches),
            })
          }
          toolbarVariant="bar"
          compactLayout
          autoHeight
        />
      </div>

      <ArReconciliationAddFileDialog
        open={addFileOpen}
        onOpenChange={setAddFileOpen}
        selection={pendingSelection}
        list={{ filters, search }}
        companyUuid={companyUuidToSend(targetCompanyUuid, singleCompanyId)}
        onUploaded={onCreated}
      />
    </div>
  );
}
