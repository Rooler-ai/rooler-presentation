"use client";

import { memo, useMemo, useState } from "react";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import { useShowCompanyColumn } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DetailPanelBody, DetailSkeleton, ResponsiveDetailShell } from "@/shared/ui/detail-shell";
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
import { ediTendersQueryConfig } from "@/shared/api/generated/edi/edi";
import type { EdiTenderDetailRead, EdiTenderStatus } from "@/shared/api/generated/models";

import { useEdiTenderDetailQuery } from "../../hooks/use-edi-tender-detail-query";
import { useInfiniteEdiTendersQuery } from "../../hooks/use-edi-tenders-query";
import { TENDER_STATUS_LABELS } from "../../model/status-labels";
import { getTendersColumns } from "./tenders-columns";
import { TenderDetailPanel } from "./tender-detail-panel";
import { TenderDrawerHeader } from "./tender-drawer-header";

/**
 * Fields this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's own status Select already writes it.
 * Two controls over one filter contradict each other; they stay available in
 * the panel.
 */
const TENDER_QUICK_FILTER_EXCLUDE = ["status"];

const STATUS_VALUES = Object.keys(TENDER_STATUS_LABELS) as EdiTenderStatus[];

/**
 * The tender inbox — the main EDI screen. A 204 never silently becomes a
 * dispatchable load; it lands here for a human to accept/decline/counter.
 */
export function TendersTable() {
  const isMobile = useIsMobile();

  // Realtime is mounted once, up in EdiWorkspaceGate — a tender arriving
  // while you're on Partners/Ledger/etc. must still invalidate this list.
  const [status, setStatus] = useState<EdiTenderStatus | "all">("all");
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "edi-tenders",
    ediTendersQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("edi_tenders_filters");
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const statusFilter = status === "all" ? undefined : JSON.stringify({ status: { $eq: status } });
  const combinedFilters = mergeFiltersJson(statusFilter, filters);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteEdiTendersQuery({
    filters: combinedFilters,
  });

  const detailQuery = useEdiTenderDetailQuery(selectedUuid);
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getTendersColumns({ onOpen: setSelectedUuid, showCompany }),
    [showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="edi-tenders"
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <Select value={status} onValueChange={(v) => setStatus(v as EdiTenderStatus | "all")}>
              <SelectTrigger className="h-8 w-40" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUS_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {TENDER_STATUS_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              exclude={TENDER_QUICK_FILTER_EXCLUDE}
            />
          </div>
        )}
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load tenders"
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
        }
      />

      <ResponsiveDetailShell
        isMobile={isMobile}
        open={Boolean(selectedUuid)}
        onCloseAction={() => setSelectedUuid(null)}
        sheetAriaTitle="Tender details"
        // Cards + map read best at a fixed comfortable width — the default
        // 50–70vw stretches the fact grid into airy two-column rows.
        // `!p-0`: the panel owns its own spacing, so its header and the rules
        // under it reach the drawer's edges (Figma 3351:74762).
        // The panel's header carries the Close (Figma 3351:74764), so the
        // sheet's own collapse chevron would be a second one in the same band.
        sheetShowClose={false}
        sheetClassName="!w-full !p-0 sm:!max-w-2xl"
        sheetBodyClassName="p-0"
        drawerBodyClassName="p-0"
      >
        <TenderDrawerHeader
          shipmentId={detailQuery.data?.shipment_id}
          status={detailQuery.data?.status}
          onClose={() => setSelectedUuid(null)}
        />
        <DetailPanelBody<EdiTenderDetailRead>
          isLoading={detailQuery.isLoading}
          isError={detailQuery.isError}
          errorMessage="Failed to load the tender."
          detail={detailQuery.data}
          // The shell no longer pads the body, so the placeholder brings its own.
          skeleton={
            <div className="p-4">
              <DetailSkeleton rows={10} variant={isMobile ? "drawer" : "sheet"} />
            </div>
          }
          notFoundMessage="Tender not found"
          render={(tender) => <TenderDetailPanel data={tender} />}
        />
      </ResponsiveDetailShell>
    </div>
  );
}

export default memo(TendersTable);
