"use client";

import { useMemo } from "react";

import {
  useTaskStore,
  type ArBatchBackgroundTaskMeta,
  type BackgroundTask,
} from "@/entities/task/model/task-store";

export type RegisterArBatchPostingTaskParams = {
  /** Background task id (`task_id` for email, batch UUID for integration `/post`). */
  id: string;
  batchUuid: string;
  streamUrl: string;
  streamTaskId?: string;
  title?: string;
};

export function registerArBatchPostingTask(params: RegisterArBatchPostingTaskParams): void {
  const arBatch: ArBatchBackgroundTaskMeta = {
    batchUuid: params.batchUuid,
    streamUrl: params.streamUrl,
    ...(params.streamTaskId ? { streamTaskId: params.streamTaskId } : {}),
  };

  useTaskStore.getState().addTask({
    id: params.id,
    type: "ar-batch",
    title: params.title ?? "Posting AR batch",
    arBatch,
  });
}

export function cancelArBatchPostingTasks(batchUuid: string): void {
  const { tasks, removeTask } = useTaskStore.getState();
  for (const [id, task] of Object.entries(tasks)) {
    if (task?.type !== "ar-batch") continue;
    if (task.arBatch?.batchUuid === batchUuid) {
      removeTask(id);
    }
  }
}

function isActiveArBatchPostingTask(task: BackgroundTask): boolean {
  return (
    task.type === "ar-batch" &&
    Boolean(task.arBatch?.streamUrl) &&
    (task.status === "pending" || task.status === "running")
  );
}

export function selectActiveArBatchPostingBatchUuids(
  tasks: Record<string, BackgroundTask>,
): string[] {
  const uuids = new Set<string>();
  for (const task of Object.values(tasks)) {
    if (!task || !isActiveArBatchPostingTask(task)) continue;
    const batchUuid = task.arBatch?.batchUuid;
    if (batchUuid) uuids.add(batchUuid);
  }
  return [...uuids];
}

/** Batch UUIDs with an active posting background task (for table status dots). */
export function useArBatchPostingStreamBatchUuids(): readonly string[] {
  const tasks = useTaskStore((state) => state.tasks);
  return useMemo(() => selectActiveArBatchPostingBatchUuids(tasks), [tasks]);
}
