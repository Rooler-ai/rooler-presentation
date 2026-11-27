"use client";

import { useState } from "react";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog } from "@/shared/ui";
import { TaskChecklistSection } from "@/shared/ui/task-checklist";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import {
  useCreateMaintenanceTaskMutation,
  useDeleteMaintenanceTaskMutation,
  useUpdateMaintenanceTaskMutation,
} from "../../hooks/use-maintenance-task-mutations";
import type { MaintenanceTaskRead } from "../../model/types";

export interface MaintenanceTasksSectionProps {
  maintenanceUuid: string;
  tasks: MaintenanceTaskRead[];
}

/**
 * "Task lines" card. Live in both page modes: task lines are child records with
 * their own endpoints, so nothing here rides on the page's Save. Delete is a data
 * deletion and goes through a confirm owned HERE — the shared table only reports
 * the click.
 */
export function MaintenanceTasksSection({ maintenanceUuid, tasks }: MaintenanceTasksSectionProps) {
  const createTask = useCreateMaintenanceTaskMutation(maintenanceUuid);
  const updateTask = useUpdateMaintenanceTaskMutation(maintenanceUuid);
  const deleteTask = useDeleteMaintenanceTaskMutation(maintenanceUuid);
  const canUpdate = useCan(PERMISSIONS.MAINTENANCE_UPDATE);
  const [pendingDeleteUuid, setPendingDeleteUuid] = useState<string | null>(null);

  return (
    <section className="flex flex-col bg-surface p-4">
      {/* `readOnly` hides the add row and the delete column — hide, never
          disable, per the RBAC rule. */}
      <TaskChecklistSection
        tasks={tasks}
        readOnly={!canUpdate}
        onCreate={(input) =>
          createTask.mutate(input, {
            onError: (error) =>
              showErrorToast(getApiErrorMessage(error, "Failed to add the task line")),
          })
        }
        onUpdate={(taskUuid, patch) =>
          updateTask.mutate(
            { taskUuid, data: patch },
            {
              onError: (error) =>
                showErrorToast(getApiErrorMessage(error, "Failed to update the task line")),
            },
          )
        }
        onDelete={setPendingDeleteUuid}
        isCreating={createTask.isPending}
      />

      <ConfirmDialog
        open={pendingDeleteUuid != null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteUuid(null);
        }}
        title="Delete this task line?"
        description="This permanently removes the task line. This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteTask.isPending}
        onConfirm={() => {
          if (!pendingDeleteUuid) return;
          deleteTask.mutate(pendingDeleteUuid, {
            onSuccess: () => setPendingDeleteUuid(null),
            onError: (error) =>
              showErrorToast(getApiErrorMessage(error, "Failed to delete the task line")),
          });
        }}
      />
    </section>
  );
}
