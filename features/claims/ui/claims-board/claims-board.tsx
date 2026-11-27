"use client";

import { useMemo, useState } from "react";

import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  ButtonsGroup,
  ButtonsGroupItem,
  ReportingBoundary,
  SearchField,
  StatTrendCard,
  toolbarDropdownTriggerClass,
  toolbarIconButtonClass,
  toolbarQuickFilterItemClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { IconChevronDown, IconDownload01 } from "@/shared/ui/icons";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
} from "@/shared/ui/query-filters";
import { ExportCountBadge } from "@/shared/ui/table-toolbar";

import {
  useClaimsBoardFilters,
  useClaimsBoardQuery,
  useClaimsBoardState,
  useClaimsStateCounts,
  useClaimsSummaryQuery,
  useDownloadClaimsCsvMutation,
} from "../../hooks/use-claims-board";
import { claimsSummaryCards, splitCurrencyFigure } from "../../lib/claims-board";
import {
  CLAIMS_BOARD_STATES,
  CLAIM_COMPANY_FAULT_FIELD,
  CLAIM_COMPANY_FAULT_OPTIONS,
  CLAIM_TYPE_ALL,
  CLAIM_TYPE_FILTER_OPTIONS,
} from "../../model/claims-board";
import { CLAIMS_BOARD_SORT_FIELDS, getClaimsBoardColumns } from "./claims-board-columns";
import { ClaimsBoardRail } from "./claims-board-rail";
import { NewClaimButton } from "./new-claim-button";

/**
 * Words for the fault decision in the filter panel and the quick filters
 * (`company_fault`, handoff 30; `withClaimFaultFilter` drops the older
 * `incident_file.company_fault`).
 */
const FILTER_OPTIONS = { [CLAIM_COMPANY_FAULT_FIELD]: CLAIM_COMPANY_FAULT_OPTIONS };
/** The fault filter's button before anything is picked. */
const FILTER_LABELS = { [CLAIM_COMPANY_FAULT_FIELD]: "Any fault decision" };
/**
 * Fields the toolbar already owns, so the quick filters leave them alone (the
 * panel keeps them): the type select, and `status` — the Status select's
 * Open / Closed / All covers it (the server's Status quick filter is a
 * free-text input).
 */
const CLAIMS_QUICK_FILTER_EXCLUDE = ["claim_type", "status"];

/**
 * Safety › Claims (Figma 5820:99979, handoff 06), under the page's title
 * header: white panels 4px apart on the secondary background — the five stat
 * cards (5820:100515), then the grid's panel, which on wide screens takes the
 * rest of the height and scrolls inside — beside the full-height explainer
 * rail. The toolbar is 5820:100567: the filter toggle, the type and Status
 * (Open / Closed / All) selects and the query-config quick filters on the
 * left; search, one [settings | export] group (the Export is the backend's CSV
 * of the filtered list) and "New claim" on the right. Column headers sort on
 * the server; a row opens the claim.
 */
export function ClaimsBoard() {
  const { claimPageHref, loadPageHref, truckPageHref, trailerPageHref, onOpenClaim } =
    useEntityDetailUrlOpeners();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const { queryConfig, isConfigLoading, rules, setRules, claimType, setClaimType, filters } =
    useClaimsBoardFilters();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(CLAIMS_BOARD_SORT_FIELDS);
  const { state, setState } = useClaimsBoardState();
  const counts = useClaimsStateCounts({ filters });

  const summary = useClaimsSummaryQuery();
  const list = useClaimsBoardQuery({ state, search, filters, sort: sortParam });
  const download = useDownloadClaimsCsvMutation();

  // Once the user narrows the board (type, panel or search — the Status
  // select alone is not), the Export wears the server total of the file.
  const isNarrowed = claimType !== CLAIM_TYPE_ALL || rules.length > 0 || Boolean(search);
  const total = list.data?.pages[0]?.meta.total;
  const exportRowCount = isNarrowed ? (total ?? null) : undefined;

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      withServerSortability(
        getClaimsBoardColumns({
          claimHref: claimPageHref,
          loadHref: loadPageHref,
          truckHref: truckPageHref,
          trailerHref: trailerPageHref,
          showCompany,
        }),
        CLAIMS_BOARD_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [
      claimPageHref,
      loadPageHref,
      truckPageHref,
      trailerPageHref,
      showCompany,
      queryConfig?.sortable,
    ],
  );

  const cards = summary.data ? claimsSummaryCards(summary.data) : null;

  const cardGrid = "grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-5";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row">
      {/* Beside the rail (xl) the column is held to the page height, so a long
          list scrolls inside the grid instead of stretching the page; stacked
          over the rail, the page scrolls as before. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1 xl:min-h-0">
        <div className="shrink-0 bg-surface p-3">
          <ReportingBoundary name="claims-summary" variant="compact" fallbackClassName="h-[128px]">
            {cards ? (
              <div className={cardGrid}>
                {cards.map((card) => (
                  <StatTrendCard
                    key={card.key}
                    label={card.label}
                    {...splitCurrencyFigure(card.value)}
                    valueClassName="text-[28px]/10"
                    trend={{ label: card.sub, direction: "none", tone: "muted" }}
                  />
                ))}
              </div>
            ) : // A failed summary (reported by the interceptor) leaves the strip empty.
            summary.isError ? null : (
              <div className={cardGrid}>
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-[128px] rounded-2xl" />
                ))}
              </div>
            )}
          </ReportingBoundary>
        </div>

        {/* The grid's panel takes what the cards leave (`autoHeight` keeps a
            short list to its rows); the toolbar's own 12px row inset is the
            panel's top padding. */}
        <div className="flex min-h-0 flex-1 flex-col bg-surface px-3 pb-3">
          <DataGridTable
            // v2: Stage, Amount and Next moved up beside the claim number
            // (FRONTEND-320) — a fresh slot so saved layouts take the new order.
            tableId="safety-claims-board-v2"
            autoHeight
            toolbarVariant="bar"
            compactLayout
            flushToolbar
            columns={columns}
            data={list.rows}
            getRowId={(row) => row.uuid}
            serverSorting={{ sorting, onSortingChange }}
            enableUserColumnPinLeft
            isLoading={list.isLoading}
            fetchNextPage={() => void list.fetchNextPage()}
            hasNextPage={Boolean(list.hasNextPage)}
            isFetchingNextPage={list.isFetchingNextPage}
            onRowClick={(claim) => onOpenClaim(claim.uuid)}
            emptyState={<p className="py-4 text-[13px] text-label-secondary">No claims match.</p>}
            onExportAll={() => download.mutate({ state, search, filters, sort: sortParam })}
            isExportDisabled={download.isPending}
            exportRowCount={exportRowCount}
            // Export and the settings gear are cells of one group on the right,
            // so the grid draws neither button itself.
            exportButton="custom"
            settingsButton="custom"
            renderToolbarLeft={() => (
              // Wraps rather than overflowing while the rail sits beside the grid.
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <QueryFilterButton
                  config={queryConfig}
                  isLoading={isConfigLoading}
                  activeCount={activeFieldCount(rules)}
                  open={filtersOpen}
                  onOpenChange={setFiltersOpen}
                  className={toolbarIconButtonClass}
                />
                <Select value={claimType} onValueChange={setClaimType}>
                  <SelectTrigger
                    aria-label="Filter by type"
                    icon={IconChevronDown}
                    className={toolbarDropdownTriggerClass}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CLAIM_TYPE_FILTER_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {/* Open / Closed / All (the list's `state`), counts in the menu only. */}
                <Select value={state} onValueChange={setState}>
                  <SelectTrigger
                    aria-label="Filter by status"
                    icon={IconChevronDown}
                    className={toolbarDropdownTriggerClass}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CLAIMS_BOARD_STATES.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        trailing={
                          counts[option.value] === undefined ? null : (
                            <span className="ms-auto ps-3 text-label-secondary tabular-nums">
                              {counts[option.value]}
                            </span>
                          )
                        }
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {/* `query-config.quick_filters` — the dimensions the backend ranks
                    first for claims. Renders nothing when it declares none. The
                    chevron moves to the right edge at 20px, as the select's. */}
                <QueryQuickFilters
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  exclude={CLAIMS_QUICK_FILTER_EXCLUDE}
                  options={FILTER_OPTIONS}
                  labels={FILTER_LABELS}
                  className="flex-wrap"
                  itemClassName={toolbarQuickFilterItemClass}
                />
              </div>
            )}
            renderToolbarRight={(_table, { exportControl, settingsMenu }) => (
              <>
                <SearchField
                  value={searchInput}
                  onChange={setSearchInput}
                  aria-label="Search claims"
                  className="w-60"
                />
                {/* Figma's 36px cells, not the group's default 44px. */}
                <ButtonsGroup className="shrink-0 [&>button]:w-9">
                  {settingsMenu}
                  {exportControl ? (
                    <ButtonsGroupItem
                      aria-label="Export table"
                      title={exportControl.title ?? "Export table"}
                      disabled={exportControl.disabled}
                      onClick={exportControl.onClick}
                      className="relative"
                    >
                      <IconDownload01 aria-hidden />
                      {/* Inset: the group's `overflow-hidden` clips a corner badge. */}
                      <ExportCountBadge count={exportControl.badgeCount} placement="inset" />
                    </ButtonsGroupItem>
                  ) : null}
                </ButtonsGroup>
              </>
            )}
            renderToolbarAfterSettings={<NewClaimButton />}
            renderBeforeBody={
              <>
                <QueryFilterError
                  isError={list.isError}
                  error={list.error}
                  fallback="Couldn't load the claims"
                  onRetry={() => void list.refetch()}
                  isRetrying={list.isFetching}
                />
                <QueryFilterPanel
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  open={filtersOpen}
                  onClose={() => setFiltersOpen(false)}
                  options={FILTER_OPTIONS}
                />
              </>
            }
          />
        </div>
      </div>

      <ReportingBoundary name="claims-rail" variant="compact">
        <ClaimsBoardRail summary={summary.data} />
      </ReportingBoundary>
    </div>
  );
}
