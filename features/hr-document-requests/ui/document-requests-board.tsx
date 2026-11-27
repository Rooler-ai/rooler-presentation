"use client";

import { useMemo, useState } from "react";

import { hrHiringDocumentsCompanyDocumentRequestsQueryConfig } from "@/shared/api/generated/hr-hiring-documents/hr-hiring-documents";
import type { CompanyDocumentRequestRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  SearchField,
  showSuccessToast,
  toolbarIconButtonClass,
  useScopedRouter,
} from "@/shared/ui";
import { DataGridTable, RowActionButtons, type RowAction } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { IconArrowNarrowUpRight, IconXClose } from "@/shared/ui/icons";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import {
  useCancelDocumentRequestMutation,
  useDocumentRequestsQuery,
  useDocumentRequestsRealtime,
} from "../hooks/use-document-requests";
import { candidateHref, canCancelDocumentRequest } from "../lib/document-requests";
import {
  DOCUMENT_REQUESTS_QUERY_CONFIG_ENTITY,
  DOCUMENT_REQUESTS_QUICK_FILTER_EXCLUDE,
} from "../model/status";
import { DOCUMENT_REQUEST_SORT_FIELDS, getDocumentRequestColumns } from "./columns";

export interface DocumentRequestsBoardProps {
  /** The active tab's `status` clause (`useDocumentRequestsTabs`), merged under the panel's rules. */
  tabFilter?: string;
}

/**
 * HR › Document requests — every hiring case's requests on the standard list stack:
 * query-config quick filters + panel, debounced server search, URL sort, infinite
 * paging. Cancel is the one company-level command in the generated client; remind and
 * mark received live on the candidate page each row links to.
 */
export function DocumentRequestsBoard({ tabFilter }: DocumentRequestsBoardProps) {
  const router = useScopedRouter();
  const canUpdate = useCan(PERMISSIONS.HIRING_CASE_UPDATE);
  useDocumentRequestsRealtime();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    DOCUMENT_REQUESTS_QUERY_CONFIG_ENTITY,
    hrHiringDocumentsCompanyDocumentRequestsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const filters = useMemo(
    () => mergeFiltersJson(tabFilter, panelFilters),
    [tabFilter, panelFilters],
  );
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(DOCUMENT_REQUEST_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim()) || undefined;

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
  } = useDocumentRequestsQuery({ filters, search, sort: sortParam });

  const cancel = useCancelDocumentRequestMutation();
  const [toCancel, setToCancel] = useState<CompanyDocumentRequestRead | null>(null);

  const columns = useMemo(
    () =>
      withServerSortability(
        getDocumentRequestColumns(),
        DOCUMENT_REQUEST_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [queryConfig?.sortable],
  );

  const renderRowActions = (row: CompanyDocumentRequestRead) => {
    const actions: RowAction[] = [
      {
        label: "Open candidate",
        icon: <IconArrowNarrowUpRight className="size-4" />,
        onSelect: () => router.push(candidateHref(row.hiring_case_uuid)),
      },
    ];
    if (canUpdate && canCancelDocumentRequest(row.status)) {
      actions.push({
        label: "Cancel request",
        icon: <IconXClose className="size-4" />,
        onSelect: () => setToCancel(row),
        destructive: true,
      });
    }
    return <RowActionButtons actions={actions} />;
  };

  const confirmCancel = () => {
    if (!toCancel) return;
    cancel.mutate(toCancel.uuid, {
      onSuccess: () => {
        showSuccessToast("Request cancelled.");
        setToCancel(null);
      },
    });
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load document requests"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <DataGridTable
        tableId="hr-document-requests"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        serverSorting={{ sorting, onSortingChange }}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderRowActions={renderRowActions}
        emptyState={
          <p className="py-10 text-center text-sm text-label-secondary">
            No document requests match.
          </p>
        }
        renderToolbarLeft={() => (
          <QueryQuickFilters
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            exclude={DOCUMENT_REQUESTS_QUICK_FILTER_EXCLUDE}
          />
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search document requests"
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
            open={filtersOpen}
          />
        }
      />

      <ConfirmDialog
        open={toCancel !== null}
        onOpenChange={(open) => {
          if (!open && !cancel.isPending) setToCancel(null);
        }}
        title="Cancel this request?"
        description={
          toCancel
            ? `${toCancel.person_name || "The candidate"} will no longer be asked for ${toCancel.doc_label}.`
            : undefined
        }
        confirmLabel="Cancel request"
        pendingLabel="Cancelling…"
        cancelLabel="Keep it"
        variant="destructive"
        isPending={cancel.isPending}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
