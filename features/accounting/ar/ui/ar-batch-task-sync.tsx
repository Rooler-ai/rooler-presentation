"use client";

import { useMemo } from "react";

import { useTaskStore } from "@/entities/task/model/task-store";

import { useArBatchPostingStream } from "../hooks/use-ar-batch-posting-stream";

/**
 * Headless sync: reconnects persisted `ar-batch` background tasks to their SSE streams.
 * Mount once in the root layout (see `background-tasks.md`).
 */
export function ARBatchTaskSync() {
  const tasks = useTaskStore((state) => state.tasks);

  const activeTaskIds = useMemo(
    () =>
      Object.keys(tasks).filter((id) => {
        const task = tasks[id];
        if (!task || task.type !== "ar-batch") return false;
        if (!task.arBatch?.streamUrl) return false;
        return task.status === "pending" || task.status === "running";
      }),
    [tasks],
  );

  return (
    <>
      {activeTaskIds.map((id) => (
        <ARBatchStreamWorker key={id} taskId={id} />
      ))}
    </>
  );
}

function ARBatchStreamWorker({ taskId }: { taskId: string }) {
  useArBatchPostingStream(taskId);
  return null;
}
