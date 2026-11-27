"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import type { BinderListItem } from "@/shared/api/generated/models";
import { useDebouncedValue, useEntityDetailUrlOpeners, useUrlParam } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SearchField, showApiErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { IconPrinter } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import { trucksKeys } from "../../api/query-keys";
import { useBindersQuery } from "../../hooks/use-binders";
import { downloadAllBinderCardsPdf } from "../../lib/binder-pdf";
import {
  BINDER_SEARCH_MAX_LENGTH,
  BINDER_STATUS_PARAM,
  parseBinderListFilter,
  withTruckDetailTab,
} from "../../lib/binders-list";
import type { BinderListFilter } from "../../model/binder";
import { TRUCK_DETAIL_TAB_PARAM } from "../detail-page/truck-detail-page-tabs";
import { getBinderColumns } from "./binder-columns";
import { BinderStatusCards } from "./binder-status-cards";
import { useScopeKey } from "@/shared/tenancy";

const getRowId = (row: BinderListItem) => row.truck_uuid;

/**
 * Fleet › Trucks › Binders (§38, `docs/guides/fleet/03-binders.md`): every
 * truck's cab binder at a glance. The four count cards are the filter
 * (`?binder_status=`), the rows come sorted by the server (gaps → expiring →
 * complete) and open the truck page on its Binder tab. The list endpoint is
 * plain params, not querykit — no filter panel, no server sort, no paging.
 */
export function BindersTable({
  renderToolbar,
}: {
  /** The Trucks page's tab strip around this body's toolbar (same contract as `TrucksTable`). */
  renderToolbar?: (toolbar: ReactNode) => ReactNode;
}) {
  const router = useScopedRouter();
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const canPrint = useCan(PERMISSIONS.TRUCK_UPDATE);
  const { truckPageHref } = useEntityDetailUrlOpeners();

  const [statusParam, setStatusParam] = useUrlParam(BINDER_STATUS_PARAM, { method: "replace" });
  const status = parseBinderListFilter(statusParam);
  const setStatus = useCallback(
    (next: BinderListFilter) => setStatusParam(next === "all" ? null : next),
    [setStatusParam],
  );

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const { data, isLoading, isError, error, refetch, isFetching } = useBindersQuery({
    status,
    search,
  });
  const rows = useMemo(() => data?.items ?? [], [data]);

  const binderHref = useCallback(
    (truckUuid: string) =>
      withTruckDetailTab(truckPageHref(truckUuid), TRUCK_DETAIL_TAB_PARAM, "binder"),
    [truckPageHref],
  );
  const columns = useMemo(() => getBinderColumns({ binderHref }), [binderHref]);

  const handleRowClick = useCallback(
    (row: BinderListItem) => {
      const href = binderHref(row.truck_uuid);
      if (href !== "#") router.push(href);
    },
    [binderHref, router],
  );

  const [isDownloading, setIsDownloading] = useState(false);
  const handleDownloadCards = async () => {
    setIsDownloading(true);
    try {
      await downloadAllBinderCardsPdf();
      showSuccessToast("QR cards downloaded");
    } catch (downloadError) {
      // HTTP failures are already reported by the interceptor (a no-op here);
      // this is the only report for a local throw (blob handling).
      logger.captureException(downloadError, { source: "trucks/binders/download-all-cards" });
      // 409 / 413 / 404 carry the backend's own sentence.
      showApiErrorToast(downloadError, "Couldn't download the QR cards.");
    } finally {
      setIsDownloading(false);
      // The all-cards PDF creates codes for trucks that had none.
      void queryClient.invalidateQueries({ queryKey: trucksKeys.bindersAll(scopeKey) });
    }
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <DataGridTable
        tableId="trucks-binders-table"
        autoHeight
        renderToolbar={renderToolbar}
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={getRowId}
        isLoading={isLoading}
        onRowClick={handleRowClick}
        emptyState={
          isError ? null : (
            <p className="py-6 text-center text-sm text-label-tertiary">No trucks match.</p>
          )
        }
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={(value) => setSearchInput(value.slice(0, BINDER_SEARCH_MAX_LENGTH))}
            placeholder="Truck or driver"
            aria-label="Search binders by truck or driver"
            className="w-[240px]"
          />
        )}
        renderToolbarEnd={
          canPrint ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px] border-line px-3 shadow-none"
              onClick={() => void handleDownloadCards()}
              disabled={isDownloading}
              aria-busy={isDownloading}
            >
              {isDownloading ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
              ) : (
                <IconPrinter className="mr-1.5 size-4" aria-hidden />
              )}
              Download QR cards
            </Button>
          ) : undefined
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load binders"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
            <BinderStatusCards cards={data?.cards} value={status} onChange={setStatus} />
            {data?.title ? (
              <h2 className="shrink-0 pb-2 text-sm/6 font-medium text-label">{data.title}</h2>
            ) : null}
          </>
        }
      />
    </div>
  );
}
