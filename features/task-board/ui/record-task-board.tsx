"use client";

import { useCallback, useMemo, useState } from "react";

import type { TaskColumnRead, TaskRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { KanbanView, type KanbanColumnDef, type KanbanPlacement } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";

import {
  useMoveRecordTaskMutation,
  useRecordTaskColumnsQuery,
  useRecordTasksQuery,
  useUpdateTaskMutation,
} from "../hooks";
import type { NewTaskDefaults } from "../model";
import { TaskCard } from "./task-card";
import { TaskCreateDialog } from "./task-create-dialog";
import { TaskDialog } from "./task-dialog";

const getTaskId = (task: TaskRead) => task.uuid;
const getTaskColumn = (task: TaskRead) => task.column.uuid;

export interface RecordTaskBoardProps {
  /** The notes / event-log vocabulary of the record ("inspections"). */
  ownerType: string;
  ownerUuid: string;
  /** The record's company: a new card is made in it (a linked card must be). */
  companyUuid?: string | null;
}

/**
 * A record page's Tasks tab (the inspection's; the claim page's board look,
 * Figma 5843:89014): the company task board's columns with the record's
 * cards (`related_owner_*`) — the board's own card, dragged between columns
 * (the board's move), "Create" in a column (a card linked to the record, in
 * its company), and the board's dialog on a card. The cards are the task
 * board's too: they show there as well. Read-only without `task:update`.
 */
export function RecordTaskBoard({
  ownerType,
  ownerUuid,
  companyUuid = null,
}: RecordTaskBoardProps) {
  const canCreate = useCan(PERMISSIONS.TASK_CREATE);
  const canUpdate = useCan(PERMISSIONS.TASK_UPDATE);
  const columnsQuery = useRecordTaskColumnsQuery();
  const tasksQuery = useRecordTasksQuery(ownerType, ownerUuid);
  const moveTask = useMoveRecordTaskMutation(ownerType, ownerUuid);
  const updateTask = useUpdateTaskMutation();
  const [openTaskUuid, setOpenTaskUuid] = useState<string | null>(null);
  const [newTask, setNewTask] = useState<NewTaskDefaults | null>(null);

  const columns = useMemo(() => columnsQuery.data ?? [], [columnsQuery.data]);
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);

  const kanbanColumns = useMemo<KanbanColumnDef[]>(() => {
    const counts = new Map<string, number>();
    for (const task of tasks) counts.set(task.column.uuid, (counts.get(task.column.uuid) ?? 0) + 1);
    return columns.map((column) => ({
      id: column.uuid,
      label: column.name,
      count: counts.get(column.uuid) ?? 0,
    }));
  }, [columns, tasks]);

  const moveToColumn = useCallback(
    (taskUuid: string, columnUuid: string, placement: KanbanPlacement) => {
      const column = columns.find((c) => c.uuid === columnUuid);
      if (column) moveTask.mutate({ taskUuid, to: column, placement });
    },
    [columns, moveTask],
  );

  const openNewTask = (columnUuid: string | null) =>
    setNewTask({
      columnUuid,
      departmentUuid: null,
      related: { owner_type: ownerType, owner_uuid: ownerUuid },
      companyUuid,
    });

  const renderCard = (task: TaskRead) => (
    <TaskCard
      task={task}
      onOpen={() => setOpenTaskUuid(task.uuid)}
      {...(canUpdate
        ? {
            onAssign: (assigneeUuids: string[]) =>
              updateTask.mutate({
                taskUuid: task.uuid,
                payload: { assignee_uuids: assigneeUuids },
              }),
          }
        : {})}
    />
  );

  const renderColumnFooter = (columnUuid: string) => (
    <button
      type="button"
      onClick={() => openNewTask(columnUuid)}
      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-1 text-sm font-medium text-label-secondary hover:bg-surface-tertiary"
    >
      <IconPlus className="size-4 shrink-0" aria-hidden />
      Create
    </button>
  );

  let body: React.ReactNode;
  if (columnsQuery.isPending || tasksQuery.isPending) {
    body = (
      <div className="flex justify-center py-10">
        <Spinner className="size-6 text-label-tertiary" />
      </div>
    );
  } else if (columnsQuery.isError || tasksQuery.isError) {
    body = (
      <CompactErrorFallback
        message="Could not load the tasks."
        onRetry={() => {
          void columnsQuery.refetch();
          void tasksQuery.refetch();
        }}
      />
    );
  } else if (columns.length === 0) {
    body = (
      <p className="text-sm/5 font-medium text-label-tertiary">
        The task board has no columns yet. Add them on the Task board.
      </p>
    );
  } else {
    body = (
      <KanbanView<TaskRead>
        variant="refresh"
        className="gap-2"
        columns={kanbanColumns}
        items={tasks}
        getId={getTaskId}
        getColumn={getTaskColumn}
        onItemMove={moveToColumn}
        onItemReorder={moveToColumn}
        disabled={!canUpdate}
        renderCard={renderCard}
        renderColumnFooter={canCreate ? renderColumnFooter : undefined}
      />
    );
  }

  return (
    <section className="flex flex-col gap-3 bg-surface p-4 xl:min-h-full">
      <h2 className="flex min-h-9 items-center text-lg/6 font-semibold text-label">Tasks</h2>
      {body}

      <TaskDialog
        taskUuid={openTaskUuid}
        listTask={tasks.find((task) => task.uuid === openTaskUuid)}
        columns={columns}
        onMoveToColumn={(task: TaskRead, column: TaskColumnRead) =>
          moveToColumn(task.uuid, column.uuid, { afterId: null, beforeId: null, index: 0 })
        }
        onClose={() => setOpenTaskUuid(null)}
      />
      <TaskCreateDialog defaults={newTask} columns={columns} onClose={() => setNewTask(null)} />
    </section>
  );
}
