"use client";

import React, { useCallback, useMemo, useState } from "react";

import { unwrapProviderError } from "@/entities/voice-assistant";
import { getErrorMessage } from "@/shared/lib/errors";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
} from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { voiceSchedulesApi } from "../api/requests";
import {
  useDeleteScheduleMutation,
  useRunScheduleNowMutation,
  useUpdateScheduleMutation,
} from "../hooks/use-schedule-mutations";
import { useSchedulesQuery } from "../hooks/use-schedules-query";
import {
  DEFAULT_SCHEDULES_SORT,
  SCHEDULE_FILTER_LABELS,
  SCHEDULE_FILTER_OPTIONS,
  SCHEDULE_SORT_FIELDS,
} from "../model/schedule-filters";
import type { ScheduleRow } from "../model/schedule-row";
import type { CallScheduleRead } from "../model/types";
import { getScheduleColumns } from "./columns";
import { ScheduleEditDialog } from "./schedule-edit-dialog";

export interface SchedulesBoardProps {
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

/**
 * Recurring call schedules (BAC-371) — the third Logs tab. Schedules are
 * created from the call and batch forms ("Run: Daily / Weekly"); here they are
 * paused, edited, run ahead of time or deleted. Run now and Delete confirm
 * first: one places real calls, the other is irreversible.
 */
export function SchedulesBoard({ renderToolbar }: SchedulesBoardProps = {}) {
  const canManage = useCan(PERMISSIONS.VOICE_CALL);
  const [editing, setEditing] = useState<CallScheduleRead | null>(null);
  const [runTarget, setRunTarget] = useState<ScheduleRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScheduleRow | null>(null);

  const updateMutation = useUpdateScheduleMutation();
  const deleteMutation = useDeleteScheduleMutation();
  const runMutation = useRunScheduleNowMutation();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "voice-schedules",
    voiceSchedulesApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const filtersParam = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);

  const { sorting, onSortingChange, sortParam } = useUrlTableSort(SCHEDULE_SORT_FIELDS);
  const effectiveSort =
    sortParam ??
    (queryConfig?.sortable?.includes("next_run_at") ? DEFAULT_SCHEDULES_SORT : undefined);

  const { rows, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useSchedulesQuery({
    filters: filtersParam,
    sort: effectiveSort,
  });

  const toggleActive = useCallback(
    async (row: ScheduleRow, next: boolean) => {
      try {
        await updateMutation.mutateAsync({ uuid: row.id, data: { is_active: next } });
        showSuccessToast(next ? "Schedule resumed" : "Schedule paused");
      } catch (error) {
        showErrorToast(unwrapProviderError(getErrorMessage(error)) || "Failed to update schedule");
      }
    },
    [updateMutation],
  );

  const columns = useMemo(
    () =>
      withServerSortability(
        getScheduleColumns({
          canManage,
          onToggleActive: toggleActive,
          onEdit: (row) => setEditing(row.raw),
          onRunNow: setRunTarget,
          onDelete: setDeleteTarget,
        }),
        SCHEDULE_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [canManage, toggleActive, queryConfig?.sortable],
  );

  const confirmRun = async () => {
    if (!runTarget) return;
    try {
      const batch = await runMutation.mutateAsync(runTarget.id);
      showSuccessToast(
        `Run started — ${batch.total_calls} call${batch.total_calls === 1 ? "" : "s"} queued`,
      );
      setRunTarget(null);
    } catch (error) {
      showErrorToast(unwrapProviderError(getErrorMessage(error)) || "Failed to run schedule");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      showSuccessToast("Schedule deleted");
      setDeleteTarget(null);
    } catch (error) {
      showErrorToast(unwrapProviderError(getErrorMessage(error)) || "Failed to delete schedule");
    }
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="voice-schedules"
          columns={columns}
          data={rows}
          isLoading={isLoading}
          title="Schedules"
          toolbarVariant="bar"
          flushToolbar
          onRowClick={canManage ? (row) => setEditing(row.raw) : undefined}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          serverSorting={{ sorting, onSortingChange }}
          renderToolbar={renderToolbar}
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
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={() => (
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={SCHEDULE_FILTER_OPTIONS}
              labels={SCHEDULE_FILTER_LABELS}
            />
          )}
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              labels={SCHEDULE_FILTER_LABELS}
              options={SCHEDULE_FILTER_OPTIONS}
              open={filtersOpen}
            />
          }
        />
      </div>

      <ScheduleEditDialog schedule={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={Boolean(runTarget)}
        onOpenChange={(open) => (!open ? setRunTarget(null) : undefined)}
        title="Run this schedule now?"
        description={
          runTarget
            ? `"${runTarget.name}" will call its ${runTarget.recipients} recipient${
                runTarget.recipients === 1 ? "" : "s"
              } right away, outside the regular cadence.`
            : undefined
        }
        confirmLabel="Run now"
        pendingLabel="Starting…"
        isPending={runMutation.isPending}
        onConfirm={() => void confirmRun()}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}
        title="Delete schedule?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" will stop running. Batches it already created stay in the log.`
            : undefined
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

export default React.memo(SchedulesBoard);
