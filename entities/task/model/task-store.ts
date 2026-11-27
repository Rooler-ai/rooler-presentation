"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type TaskStatus = "pending" | "running" | "completed" | "failed" | "cancelled";
export type TaskType = "export" | "ar-batch" | "import" | "accounting-sync";

/** Stream metadata for `type: "ar-batch"` tasks (persisted for reconnect). */
export interface ArBatchBackgroundTaskMeta {
  batchUuid: string;
  streamUrl: string;
  /** Post-via-email: sent as `task_id` query param on GET stream. */
  streamTaskId?: string;
}

export interface BackgroundTask {
  id: string;
  type: TaskType;
  title: string;
  status: TaskStatus;
  progress: number; // 0-100
  message?: string;
  downloadUrl?: string;
  errorDetail?: string;
  connectionStatus?: "connecting" | "connected" | "reconnecting" | "error" | "idle";
  createdAt: number;
  /** Present when {@link BackgroundTask.type} is `"ar-batch"`. */
  arBatch?: ArBatchBackgroundTaskMeta;
  meta?: Record<string, unknown>;
}

interface BackgroundTasksState {
  tasks: Record<string, BackgroundTask>;

  // Actions
  addTask: (task: Omit<BackgroundTask, "status" | "progress" | "createdAt">) => void;
  updateTask: (id: string, updates: Partial<BackgroundTask>) => void;
  removeTask: (id: string) => void;
  clearAll: () => void;
}

export const useTaskStore = create<BackgroundTasksState>()(
  persist(
    (set) => ({
      tasks: {},

      addTask: (task) =>
        set((state) => ({
          tasks: {
            ...state.tasks,
            [task.id]: {
              ...task,
              status: "pending",
              progress: 0,
              createdAt: Date.now(),
            },
          },
        })),

      updateTask: (id, updates) =>
        set((state) => {
          if (!state.tasks[id]) return state;
          return {
            tasks: {
              ...state.tasks,
              [id]: { ...state.tasks[id], ...updates },
            },
          };
        }),

      removeTask: (id) =>
        set((state) => {
          const { [id]: _removed, ...rest } = state.tasks;
          return { tasks: rest };
        }),

      clearAll: () => set({ tasks: {} }),
    }),
    {
      name: "rooler-background-tasks",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state, error) => {
        if (state && !error) {
          state.tasks = Object.fromEntries(
            Object.entries(state.tasks).filter(
              ([, task]) =>
                task.status !== "completed" &&
                task.status !== "failed" &&
                task.status !== "cancelled",
            ),
          );
        }
      },
    },
  ),
);
