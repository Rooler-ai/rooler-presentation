"use client";

import React, { useMemo } from "react";
import { useTaskStore } from "@/entities/task/model/task-store";
import { useExportStream } from "../api/use-exports";

/**
 * A headless component that synchronizes all active export tasks with their SSE streams.
 * Mount this once in the root layout.
 */
export function ExportTaskSync() {
  const tasks = useTaskStore((state) => state.tasks);

  const activeExportIds = useMemo(
    () =>
      Object.keys(tasks).filter((id) => {
        const task = tasks[id];
        if (!task) return false;
        return (
          task.type === "export" &&
          (task.status === "pending" ||
            task.status === "running" ||
            (task.status === "completed" && !task.downloadUrl))
        );
      }),
    [tasks],
  );

  return (
    <>
      {activeExportIds.map((id) => (
        <ExportStreamWorker key={id} jobUuid={id} />
      ))}
    </>
  );
}

function ExportStreamWorker({ jobUuid }: { jobUuid: string }) {
  // This hook updates the global task store via its internal useEffect
  useExportStream(jobUuid);
  return null;
}
