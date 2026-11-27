"use client";

import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { getApiErrorMessage } from "@/shared/lib/errors";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutGrid, Plus, Table2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import type { ExportQuery } from "@/shared/api/generated/models";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableStatusDot } from "@/shared/ui/table-cells";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  useQueryConfig,
  useUrlFilterRules,
  rulesToFiltersParam,
  supportsFilter,
  type FilterFieldOption,
  type FilterRule,
} from "@/shared/ui/query-filters";
import { cn } from "@/shared/lib/cn";
import { fleetIssuesIssuesQueryConfig } from "@/shared/api/generated/fleet-issues/fleet-issues";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { useUrlParam } from "@/shared/hooks/use-url-param";
import { useEntityDetailUrlOpeners } from "@/shared/hooks/use-entity-detail-url-openers";
import { appRelativePathname } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { getIssueColumns, ISSUE_SORT_FIELDS } from "./columns";
import { IssuePanel } from "./issue-panel";
import { IssuesKanban } from "./issues-kanban";
import { IssuesArchivedList } from "./issues-archived-list";
import { DISPLAY_STATUS_CONFIG } from "../model/display-status-config";
import { ISSUE_STATUS_OPTIONS } from "../model/issue-form-schema";
import { useInfiniteIssuesQuery } from "../hooks/use-issues-query";
import { useIssueCountsQuery } from "../hooks/use-issue-counts-query";
import { useCompleteIssueMutation, useArchiveIssueMutation } from "../hooks/use-issue-mutations";
import {
  ISSUE_TABS,
  ISSUE_TAB_LABELS,
  isIssueTab,
  tabFilterRules,
  type IssueTab,
} from "../lib/tab-filters";
import { toolbarIconButtonClass, useScopedRouter, useShowCompanyColumn } from "@/shared/ui";

/**
 * Fields this board owns through another control, kept out of the toolbar's
 * quick filters — the Current / Archived tabs already write it.
 * Two controls over one filter contradict each other; they stay available in
 * the panel.
 */
const ISSUE_QUICK_FILTER_EXCLUDE = ["is_archived"];

const TAB_PARAM = "tab";
/**
 * Retired deep-link for the detail modal (`?issue=<uuid>`). The modal is gone —
 * links that still carry it are forwarded to the detail page (see below).
 */
const LEGACY_ISSUE_PARAM = "issue";

/**
 * The filter panel shows EVERY field in `query-config.filterable` (no `fields`
 * restriction → it stays in sync with the backend automatically). These maps just
 * prettify labels and give the `status` enum nice option text; any key without a
 * label falls back to a humanized name.
 */
/** 36px square icon buttons of the design-refresh toolbar (see Drivers/Trucks). */

const ISSUE_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: ISSUE_STATUS_OPTIONS.map((s) => ({ value: s.value, label: s.label })),
};

/** Querykit path for the issue → driver relation (see `IssueListRead.driver`). */
const ISSUE_DRIVER_FILTER_FIELD = "driver.uuid";

export interface IssuesBoardProps {
  /**
   * Export the checked issues — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (tab + scope + panel filters, sort) so
   * the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
  /** Scope to one driver's tasks (the driver detail page's Fleet tab). */
  driverUuid?: string;
  /**
   * Drop the toolbar — set selector, view toggle, sort, filters and the
   * Create CTA — plus the status-count chips, leaving a bare table. For hosts
   * that embed the list as one section among several.
   */
  hideToolbar?: boolean;
  /**
   * Size the grid to its rows instead of filling the host's height. It still
   * shrinks and scrolls once the rows exceed a height the host caps.
   */
  autoHeight?: boolean;
  /**
   * Query-param the filter panel reads/writes. Override when more than one
   * filterable table shares a route, so their `?filters=` state does not collide.
   */
  filtersParamKey?: string;
}

export function IssuesBoard({
  onExport,
  onExportAll,
  isExportDisabled,
  driverUuid,
  hideToolbar = false,
  autoHeight = false,
  filtersParamKey,
}: IssuesBoardProps = {}) {
  const isMobile = useIsMobile();
  const [tabParam, setTabParam] = useUrlParam(TAB_PARAM);

  const activeTab: IssueTab = isIssueTab(tabParam) ? (tabParam as IssueTab) : "current";
  const [view, setView] = useState<"table" | "kanban">("table");
  // Kanban is offered for the "Current" set only — Archived is list-only and
  // Scheduled is an inert placeholder.
  const canKanban = activeTab === "current";
  const isKanban = view === "kanban" && canKanban;

  // ── Panel state (create / edit form) ────────────────────────────────────────
  const [panelIssueId, setPanelIssueId] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const openCreate = useCallback(() => {
    setPanelIssueId(null);
    setIsPanelOpen(true);
  }, []);

  const router = useScopedRouter();

  // ── Detail navigation ───────────────────────────────────────────────────────
  // Every mention of a task navigates to its detail page; the modal is gone.
  //
  // From the Issues route itself the link is the bare page URL — no `?from=`:
  // the page's back arrow already defaults to `/fleet/issues`, and the user
  // asked for a clean address in the bar. The `?from=` variant stays for every
  // OTHER host of this board (the driver page's Fleet tab), where "back" must
  // return to that record, not to the issues list.
  const { onOpenIssue, issuePageHref: issuePageHrefWithFrom } = useEntityDetailUrlOpeners();
  const pathname = usePathname();
  const isIssuesRoute = appRelativePathname(pathname) === "/fleet/issues";
  const issuePageHref = useCallback(
    (issueId: string) =>
      isIssuesRoute ? `/fleet/issues/${issueId}` : issuePageHrefWithFrom(issueId),
    [isIssuesRoute, issuePageHrefWithFrom],
  );
  const openDetail = useCallback(
    (issueId: string) => {
      if (isIssuesRoute) router.push(issuePageHref(issueId));
      else onOpenIssue(issueId);
    },
    [isIssuesRoute, router, issuePageHref, onOpenIssue],
  );

  // Legacy `?issue=<uuid>` deep links (bookmarks, pasted URLs, old emails)
  // forward to the page. Deliberately WITHOUT a `?from=`: the current URL still
  // carries `?issue=`, so handing it to the page's back arrow would bounce the
  // user straight back here and forward again. This lives in the board rather
  // than `EntityDetailPanels` because the board is also mounted inside the
  // driver page's Fleet tab, where `EntityDetailPanels`' forward would fire on
  // a route that never owned the param.
  const searchParams = useSearchParams();
  const legacyIssueId = searchParams.get(LEGACY_ISSUE_PARAM);

  useEffect(() => {
    if (!legacyIssueId) return;
    router.replace(`/fleet/issues/${legacyIssueId}`);
  }, [legacyIssueId, router]);

  // ── Filters / sort ──────────────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "issues",
    fleetIssuesIssuesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  // The active set (Current / Archived) + the caller's driver scope + the user's
  // rules → one canonical filters param. The SAME rules drive both Table and
  // Kanban — status is just the visual grouping (table column / Kanban column),
  // not part of the set selection.
  const canFilterByDriver = supportsFilter(queryConfig, ISSUE_DRIVER_FILTER_FIELD, "$eq");
  const filters = useMemo(() => {
    const scopeRules: FilterRule[] =
      driverUuid && canFilterByDriver
        ? [{ id: "scope-driver", field: ISSUE_DRIVER_FILTER_FIELD, op: "$eq", value: driverUuid }]
        : [];
    return rulesToFiltersParam(
      [...tabFilterRules(activeTab), ...scopeRules, ...rules],
      queryConfig,
    );
  }, [activeTab, driverUuid, canFilterByDriver, rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(ISSUE_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // ── Mutations ───────────────────────────────────────────────────────────────
  const completeMutation = useCompleteIssueMutation();
  const archiveMutation = useArchiveIssueMutation();

  const handleComplete = useCallback(
    async (id: string) => {
      try {
        await completeMutation.mutateAsync(id);
        showSuccessToast("Task completed");
      } catch (error) {
        showErrorToast(getApiErrorMessage(error, "Failed to complete task"));
      }
    },
    [completeMutation],
  );

  const handleToggleArchive = useCallback(
    async (id: string, archived: boolean) => {
      try {
        await archiveMutation.mutateAsync({ uuid: id, archived });
        showSuccessToast(archived ? "Task archived" : "Task unarchived");
      } catch (error) {
        showErrorToast(getApiErrorMessage(error, "Failed to update task"));
      }
    },
    [archiveMutation],
  );

  // ── Data ─────────────────────────────────────────────────────────────────────
  // Scoped mode waits for the config: without the driver clause the list would
  // quietly show every task, which a driver section would present as theirs.
  const scopeReady = !driverUuid || canFilterByDriver;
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
  } = useInfiniteIssuesQuery({
    filters,
    sort: sortParam,
    enabled: scopeReady,
  });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the issues on screen — the tab and a driver scope are
     filter clauses on this one endpoint, so they travel too. Once the user
     narrows the board (panel filters) the Export button and dialog say how
     many rows the file will hold — the server total, `null` while it loads. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: null, sort: sortParam ?? null }),
    [filters, sortParam],
  );
  const exportRowCount = rules.length > 0 ? (listData ? total : null) : undefined;
  const { data: counts } = useIssueCountsQuery({
    filters,
    enabled: !hideToolbar && scopeReady,
  });

  const canCreate = useCan(PERMISSIONS.ISSUE_CREATE);
  const canUpdate = useCan(PERMISSIONS.ISSUE_UPDATE);

  // ── Columns ────────────────────────────────────────────────────────────────
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      withServerSortability(
        getIssueColumns({
          canUpdate,
          issueHref: issuePageHref,
          onComplete: handleComplete,
          onToggleArchive: handleToggleArchive,
          showCompany,
        }),
        ISSUE_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [
      canUpdate,
      issuePageHref,
      handleComplete,
      handleToggleArchive,
      queryConfig?.sortable,
      showCompany,
    ],
  );

  const renderToolbar = (toolbar: React.ReactNode) => (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex shrink-0 items-center gap-2">
        {/* The set selector (Current / Scheduled / Archived). */}
        <Select value={activeTab} onValueChange={(tab) => setTabParam(tab as IssueTab)}>
          <SelectTrigger
            className="h-9 w-44 rounded-[10px] border-line shadow-none"
            aria-label="Task set"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ISSUE_TABS.map((tab) => (
              <SelectItem key={tab} value={tab}>
                {ISSUE_TAB_LABELS[tab]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* Display mode: Table ⇄ Kanban — only for the "Current" set. */}
        {canKanban ? (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant={isKanban ? "ghost" : "secondary"}
              size="icon"
              className="size-9 rounded-[10px] shadow-none"
              aria-label="Table view"
              aria-pressed={!isKanban}
              onClick={() => setView("table")}
            >
              <Table2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant={isKanban ? "secondary" : "ghost"}
              size="icon"
              className="size-9 rounded-[10px] shadow-none"
              aria-label="Kanban view"
              aria-pressed={isKanban}
              onClick={() => setView("kanban")}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">{toolbar}</div>
    </div>
  );

  if (driverUuid && !isConfigLoading && !canFilterByDriver) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Tasks cannot be listed per driver yet.
      </p>
    );
  }

  return (
    <div className={cn("flex min-h-0 w-full flex-col gap-3", autoHeight ? "max-h-full" : "flex-1")}>
      <div className={cn("flex min-h-0 flex-col", !autoHeight && "flex-1")}>
        <DataGridTable
          autoHeight={autoHeight}
          tableId={driverUuid ? "fleet-issues-board-driver" : "fleet-issues-board"}
          emptyState={driverUuid ? "No tasks for this driver." : undefined}
          columns={columns}
          data={rows}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          // The design-refresh bar: one right-hand cluster — the icon
          // buttons, table settings, then the CTA (HR > Drivers, Fleet >
          // Trucks). The page header already says "Issues", so the toolbar
          // carries no title of its own.
          toolbarVariant={hideToolbar ? undefined : "bar"}
          flushToolbar={!hideToolbar}
          compactLayout
          renderToolbar={hideToolbar ? () => null : renderToolbar}
          bodyOverride={
            activeTab === "archived" ? (
              <IssuesArchivedList rows={rows} onOpen={openDetail} canUpdate={canUpdate} />
            ) : isKanban ? (
              <IssuesKanban rows={rows} onOpen={openDetail} canUpdate={canUpdate} />
            ) : undefined
          }
          enableSelection
          // Rows are keyed by uuid (`IssueRow.id`), so a selection survives a
          // filter change and the ids the grid hands back are the uuids.
          onExport={
            onExport
              ? (selected, exportFilters, selectedRowIds) =>
                  onExport(selectedRowIds ?? selected.map((row) => row.id), exportFilters)
              : undefined
          }
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
          exportQuery={exportQuery}
          exportRowCount={exportRowCount}
          exportSelectionViaToolbar
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={
            hideToolbar
              ? undefined
              : () => (
                  <QueryQuickFilters
                    config={queryConfig}
                    rules={rules}
                    onChange={setRules}
                    exclude={ISSUE_QUICK_FILTER_EXCLUDE}
                  />
                )
          }
          renderToolbarEnd={
            hideToolbar ? undefined : (
              /* Filtering keeps its own button; the separate Sort button is
                 gone — the column headers carry sorting, and the kanban view
                 never offered it anyway. */
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
            )
          }
          renderBeforeBody={
            hideToolbar ? null : (
              <>
                <QueryFilterError
                  isError={isListError}
                  error={listError}
                  fallback="Failed to load issues"
                  onRetry={() => void refetchList()}
                  isRetrying={isListFetching}
                />
                <QueryFilterPanel
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  options={ISSUE_FILTER_OPTIONS}
                  open={filtersOpen}
                />
              </>
            )
          }
          renderToolbarAfterSettings={
            hideToolbar || !canCreate ? undefined : (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                onClick={openCreate}
              >
                <Plus className="mr-1.5 size-4" />
                Add task
              </Button>
            )
          }
        />
      </div>

      <div className={cn("flex shrink-0 flex-wrap items-center gap-2", hideToolbar && "hidden")}>
        {DISPLAY_STATUS_CONFIG.map((s) => {
          const count =
            s.value === "upcoming"
              ? counts?.upcoming
              : s.value === "due_soon"
                ? counts?.due_soon
                : counts?.expiry;
          return (
            <span
              key={s.value}
              className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium"
            >
              <TableStatusDot color={s.color} className="shrink-0" />
              <span className="uppercase tracking-wide text-muted-foreground">{s.label}</span>
              <span className="tabular-nums">{count ?? 0}</span>
            </span>
          );
        })}
      </div>

      <IssuePanel
        isOpen={isPanelOpen}
        isMobile={isMobile}
        issueId={panelIssueId}
        onClose={() => setIsPanelOpen(false)}
        onSaved={() => setIsPanelOpen(false)}
      />
    </div>
  );
}

export default React.memo(IssuesBoard);
