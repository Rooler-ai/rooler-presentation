"use client";

import React, { useCallback, useMemo, useState } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";
import { CirclePlus } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableSort } from "@/shared/ui/table-toolbar";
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
import { CalendarViewToggle, useCalendarView } from "@/shared/ui/calendar-view-toggle";

import { hrLeaveRequestsApi } from "../api/requests";
import { useInfiniteLeaveRequestsQuery } from "../hooks/use-leave-requests-query";
import type { LeaveRequestRead } from "../model/types";
import { getLeaveRequestColumns } from "./leave-requests-columns";
import { CreateLeaveRequestDialog } from "./create-leave-request-dialog/create-leave-request-dialog";
import { LeaveRequestsCalendarView } from "./leave-requests-calendar-view";
import {
  LeaveActionDialogs,
  type LeaveDialogKind,
  type LeaveDialogTarget,
} from "./actions/leave-action-dialogs";

/** Stable, board-wide key the Calendar toggle persists under. */
const LEAVE_REQUESTS_CALENDAR_KEY = "hr-leave-requests-calendar";

/**
 * HR Leave Requests — server-driven table of driver leave requests with
 * declarative filters and sort.
 */
export function LeaveRequestsTable() {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "hr-leave-requests",
    hrLeaveRequestsApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // Calendar view (persisted toggle in Table Settings) — swaps the table body
  // for the month calendar of leave ranges.
  const { enabled: calendarEnabled } = useCalendarView(LEAVE_REQUESTS_CALENDAR_KEY);
  const serverFilters = useMemo(
    () => rulesToFiltersParam(rules, queryConfig),
    [rules, queryConfig],
  );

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
  } = useInfiniteLeaveRequestsQuery({
    filters: serverFilters,
  });

  const showCompany = useShowCompanyColumn();
  const [dialogTarget, setDialogTarget] = useState<LeaveDialogTarget | null>(null);
  const openDialog = useCallback(
    (kind: LeaveDialogKind, request: LeaveRequestRead) => setDialogTarget({ kind, request }),
    [],
  );
  const columns = useMemo(
    () => getLeaveRequestColumns({ showCompany, onOpenDialog: openDialog }),
    [showCompany, openDialog],
  );

  const [createOpen, setCreateOpen] = useState(false);
  const canCreate = useCan(PERMISSIONS.LEAVE_REQUEST_CREATE);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <DataGridTable
        tableId="hr-leave-requests"
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        title="Leave request"
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight">Leave request</h1>
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
          </div>
        )}
        renderSettingsExtra={<CalendarViewToggle viewKey={LEAVE_REQUESTS_CALENDAR_KEY} />}
        hideTableViewSettings={calendarEnabled}
        bodyOverride={calendarEnabled ? <LeaveRequestsCalendarView /> : undefined}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load leave requests"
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
        renderToolbarRight={(table: TanstackTable<LeaveRequestRead>) => (
          <>
            {canCreate ? (
              <Button className="h-8 cursor-pointer" onClick={() => setCreateOpen(true)}>
                <CirclePlus className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">New Leave Request</span>
                <span className="sm:hidden">New</span>
              </Button>
            ) : null}
            <TableSort table={table} columns={table.getAllColumns()} />
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
            />
          </>
        )}
      />

      <CreateLeaveRequestDialog open={createOpen} onOpenChange={setCreateOpen} />
      <LeaveActionDialogs target={dialogTarget} onClose={() => setDialogTarget(null)} />
    </div>
  );
}

export default React.memo(LeaveRequestsTable);
