"use client";

import { useCallback, useMemo } from "react";

import type { LoadTaskRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { loadTaskPath } from "@/shared/lib/load-detail-tabs";
import { useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import { useMyLoadTaskTotalsQuery, useMyLoadTasksQuery } from "../../hooks/use-my-load-tasks";
import { myLoadTaskTotalCells } from "../../model/my-load-tasks";
import { getMyLoadTaskColumns } from "./my-load-tasks-columns";

const NO_TASKS: LoadTaskRead[] = [];

/**
 * "My tasks" on the loads board: every load task assigned to the caller,
 * across the loads of the whole selection, with the counts per status above.
 * A row opens its load on the Tasks tab with the task's dialog. Under several
 * selected companies the rows name their company.
 */
export function MyLoadTasksTable() {
  const router = useScopedRouter();
  const showCompany = useShowCompanyColumn();

  const tasksQuery = useMyLoadTasksQuery();
  const totalsQuery = useMyLoadTaskTotalsQuery();

  const rows = useMemo(
    () => tasksQuery.data?.pages.flatMap((page) => page.items ?? NO_TASKS) ?? NO_TASKS,
    [tasksQuery.data],
  );
  const columns = useMemo(() => getMyLoadTaskColumns({ showCompany }), [showCompany]);
  const totals = totalsQuery.data ? myLoadTaskTotalCells(totalsQuery.data) : null;

  const openTask = useCallback(
    (task: LoadTaskRead) => router.push(loadTaskPath(task.load.uuid, task.uuid)),
    [router],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <DataGridTable
        tableId="loads-my-tasks"
        columns={columns}
        data={rows}
        getRowId={(task) => task.uuid}
        isLoading={tasksQuery.isLoading}
        fetchNextPage={() => void tasksQuery.fetchNextPage()}
        hasNextPage={tasksQuery.hasNextPage}
        isFetchingNextPage={tasksQuery.isFetchingNextPage}
        toolbarVariant="bar"
        flushToolbar
        onRowClick={openTask}
        emptyState={
          <p className="py-10 text-center text-sm text-label-tertiary">
            No load tasks are assigned to you.
          </p>
        }
      />
      <div className="flex w-full shrink-0 items-center gap-4 overflow-x-auto text-sm text-label-secondary">
        {(totals ?? myLoadTaskTotalCells({})).map((cell) => (
          <div key={cell.label} className="flex shrink-0 items-center gap-2">
            <span className="text-label-tertiary">{cell.label}:</span>
            <span
              className={cn(
                "font-semibold text-label",
                !totals && "animate-pulse text-label-tertiary",
              )}
            >
              {totals ? cell.value : "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
