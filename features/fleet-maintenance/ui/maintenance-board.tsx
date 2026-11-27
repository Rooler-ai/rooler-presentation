"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { usePathname } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableStatusDot } from "@/shared/ui/table-cells";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { fleetMaintenanceMaintenanceQueryConfig } from "@/shared/api/generated/fleet-maintenance/fleet-maintenance";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { useUrlParam } from "@/shared/hooks/use-url-param";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { CalendarViewToggle, useCalendarView } from "@/shared/ui/calendar-view-toggle";

import { getMaintenanceColumns, MAINTENANCE_SORT_FIELDS } from "./columns";
import { MaintenanceCalendarView } from "./maintenance-calendar-view";
import { CompleteServiceDialog } from "./detail/complete-service-dialog";
import { MaintenancePanel } from "./maintenance-panel";
import { DISPLAY_STATUS_CONFIG } from "../model/display-status-config";
import { useInfiniteMaintenanceQuery } from "../hooks/use-maintenance-query";
import { useMaintenanceCountsQuery } from "../hooks/use-maintenance-counts-query";
import { useArchiveMaintenanceMutation } from "../hooks/use-maintenance-mutations";
import { toolbarIconButtonClass, useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { appRelativePathname } from "@/shared/tenancy";

const MAINTENANCE_PARAM = "maintenance";

/**
 * The toolbar's quick filters are about WHICH UNIT: Truck (from the backend's
 * list) and Trailer beside it. Active / Inactive and Next due date stay in the
 * filter panel — the due state is already the board's status counts, and the
 * calendar view is the date filter. Module constants, so the memo inside
 * `QueryQuickFilters` keeps a stable identity.
 */
const QUICK_FILTER_EXCLUDE = ["is_active", "next_due_date"];
const QUICK_FILTER_INCLUDE = [{ field: "trailer.uuid", after: "truck.uuid" }];

/** Stable, board-wide key the Calendar toggle persists under. */
const MAINTENANCE_CALENDAR_KEY = "fleet-maintenance-calendar";

/** 36px square icon buttons of the design-refresh toolbar (see Drivers/Trucks). */

export interface MaintenanceBoardProps {
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  onExportAll?: (filters?: Record<string, unknown>) => void;
  isExportDisabled?: boolean;
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

export function MaintenanceBoard({
  onExport,
  onExportAll,
  isExportDisabled,
  renderToolbar,
}: MaintenanceBoardProps = {}) {
  // Calendar view (persisted toggle in Table Settings) — swaps the table body
  // for the month calendar of due items.
  const { enabled: calendarEnabled } = useCalendarView(MAINTENANCE_CALENDAR_KEY);

  // A record opens on its own page (`/fleet/maintenance/{uuid}?from=…`).
  const { onOpenMaintenance: openDetail } = useEntityDetailUrlOpeners();

  // The detail used to be a dialog on THIS page, addressed as
  // `?maintenance=<uuid>`. Links in that shape are still out there (chats,
  // bookmarks), so forward them to the page instead of opening nothing.
  const [legacyDetailId] = useUrlParam(MAINTENANCE_PARAM);
  const legacyRouter = useScopedRouter();
  const legacyPathname = usePathname();
  useEffect(() => {
    if (!legacyDetailId || !legacyPathname) return;
    // App-relative, so the scoped router re-attaches the organization and the
    // company selection a bare pathname would drop.
    legacyRouter.replace(`${appRelativePathname(legacyPathname)}/${legacyDetailId}`);
  }, [legacyDetailId, legacyPathname, legacyRouter]);

  // Complete (mark serviced) dialog — opened from a table row action.
  const [completeId, setCompleteId] = useState<string | null>(null);

  // Create panel. `createDueDate` is set when it opens from a calendar day, so
  // the form starts with that day as "Next due".
  const [createOpen, setCreateOpen] = useState(false);
  const [createDueDate, setCreateDueDate] = useState<string | undefined>(undefined);
  const openCreate = useCallback((dueDate?: string) => {
    setCreateDueDate(dueDate);
    setCreateOpen(true);
  }, []);

  // ── Filters / sort ──────────────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "maintenance",
    fleetMaintenanceMaintenanceQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(MAINTENANCE_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // ── Mutations ───────────────────────────────────────────────────────────────
  const archiveMutation = useArchiveMaintenanceMutation();
  const handleToggleArchive = useCallback(
    (id: string, archived: boolean) => {
      archiveMutation.mutate(
        { uuid: id, archived },
        {
          onSuccess: () => toast.success(archived ? "Archived" : "Unarchived"),
          onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update")),
        },
      );
    },
    [archiveMutation],
  );

  // Complete (mark serviced) — opens the record dialog for that item.
  const handleComplete = useCallback((id: string) => setCompleteId(id), []);

  // ── Data ─────────────────────────────────────────────────────────────────────
  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteMaintenanceQuery({
    filters,
    sort: sortParam,
  });
  const { data: counts } = useMaintenanceCountsQuery({ filters });

  const canCreate = useCan(PERMISSIONS.MAINTENANCE_CREATE);
  const canUpdate = useCan(PERMISSIONS.MAINTENANCE_UPDATE);

  // ── Columns ────────────────────────────────────────────────────────────────
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      withServerSortability(
        getMaintenanceColumns({
          canUpdate,
          onOpen: openDetail,
          onComplete: handleComplete,
          onToggleArchive: handleToggleArchive,
          showCompany,
        }),
        MAINTENANCE_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [
      canUpdate,
      openDetail,
      handleComplete,
      handleToggleArchive,
      queryConfig?.sortable,
      showCompany,
    ],
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="fleet-maintenance"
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
          // Trucks). The page header already says "Maintenance", so the toolbar
          // carries no title of its own.
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          renderToolbar={renderToolbar}
          enableSelection
          onExport={
            onExport
              ? (selected, f) =>
                  onExport(
                    selected.map((row) => row.id),
                    f,
                  )
              : undefined
          }
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={() => (
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              exclude={QUICK_FILTER_EXCLUDE}
              include={QUICK_FILTER_INCLUDE}
            />
          )}
          renderToolbarEnd={
            /* Filtering keeps its own button; the separate Sort button is gone
               — the column headers carry sorting, as on every table on this
               shell. */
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
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load maintenance"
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
          renderSettingsExtra={<CalendarViewToggle viewKey={MAINTENANCE_CALENDAR_KEY} />}
          hideTableViewSettings={calendarEnabled}
          bodyOverride={
            calendarEnabled ? (
              <MaintenanceCalendarView
                // The page pads the board by 16px on each side. The panels cancel
                // it and run edge to edge, so their own 16px inset lines the
                // calendar up with the page title and the toolbar instead of
                // doubling to 32px. Sides only — the status counts sit below.
                className="-mx-4"
                filters={filters}
                onSelect={openDetail}
                onAddOnDay={canCreate ? openCreate : undefined}
              />
            ) : undefined
          }
          renderToolbarAfterSettings={
            canCreate ? (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                onClick={() => openCreate()}
              >
                <Plus className="mr-1.5 size-4" />
                Add maintenance
              </Button>
            ) : undefined
          }
        />
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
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

      <CompleteServiceDialog
        maintenanceUuid={completeId}
        open={Boolean(completeId)}
        onClose={() => setCompleteId(null)}
      />
      <MaintenancePanel
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => setCreateOpen(false)}
        initialDueDate={createDueDate}
      />
    </div>
  );
}

export default React.memo(MaintenanceBoard);
