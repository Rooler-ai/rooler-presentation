"use client";

import { useMemo, useState, type ReactNode } from "react";

import {
  ESIGN_DOCUMENT_STATUS,
  esignStatusFilterJson,
  EsignStatusSelect,
  EsignSubmittedToolbar,
} from "@/entities/esign";
import { eSignEsignDocumentsQueryConfig } from "@/shared/api/generated/e-sign/e-sign";
import { useDebouncedValue } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { QueryFilterError, useQueryConfig } from "@/shared/ui/query-filters";

import { useEsignDocuments } from "../hooks/use-esign-documents";
import { getEsignDocumentColumns } from "./esign-document-columns";

/** The document `status` values, under the labels the rows use. */
const STATUS_OPTIONS = Object.entries(ESIGN_DOCUMENT_STATUS).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

/**
 * E-sign › Submitted › Documents (Figma 6431:114020): the toolbar
 * (`toolbarStart` — the page's Packages | Documents switch — then search and
 * the status dropdown, each only when `GET /esign/documents/query-config`
 * offers it) over one row per document of every package, open items first
 * (the backend's default order). More rows load as the grid scrolls; a
 * document's name opens its package (in the row's company). Under several
 * selected companies each row names its company.
 */
export function EsignDocumentsBoard({ toolbarStart }: { toolbarStart?: ReactNode }) {
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  const { data: config } = useQueryConfig("esign-documents", eSignEsignDocumentsQueryConfig, {
    enabled: canRead,
  });
  // Until the config answers, assume the documented fields; then follow it.
  const canFilterStatus = !config || Boolean(config.filterable?.status);
  const canSearch = !config || (config.searchable?.length ?? 0) > 0;

  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim());

  const documents = useEsignDocuments({
    search: canSearch ? debouncedSearch : undefined,
    filters: canFilterStatus ? esignStatusFilterJson(status) : undefined,
  });
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => getEsignDocumentColumns({ showCompany }), [showCompany]);
  const isFiltered = Boolean(debouncedSearch) || status !== null;

  return (
    <DataGridTable
      tableId="esign-documents"
      columns={columns}
      data={documents.rows}
      getRowId={(row) => row.uuid}
      isLoading={documents.isLoading}
      fetchNextPage={() => void documents.fetchNextPage()}
      hasNextPage={documents.hasNextPage}
      isFetchingNextPage={documents.isFetchingNextPage}
      autoHeight
      estimatedRowHeight={60}
      emptyState={
        isFiltered ? "No documents match. Try another status or search." : "No documents sent yet."
      }
      hideViewOptions
      renderToolbar={() => (
        <EsignSubmittedToolbar
          start={toolbarStart}
          search={canSearch ? search : undefined}
          onSearchChange={setSearch}
          searchLabel="Search documents"
          status={
            canFilterStatus ? (
              <EsignStatusSelect
                value={status}
                onChange={setStatus}
                allLabel="All documents"
                options={STATUS_OPTIONS}
              />
            ) : null
          }
        />
      )}
      renderBeforeBody={
        <QueryFilterError
          isError={documents.isError}
          error={documents.error}
          fallback="Couldn't load the documents"
          onRetry={() => void documents.refetch()}
          isRetrying={documents.isFetching}
        />
      }
    />
  );
}
