"use client";

import { useState } from "react";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog } from "@/shared/ui";
import { TaskChecklistSection } from "@/shared/ui/task-checklist";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { type IssueTaskRead } from "../../model/types";
import {
  useCreateIssueTaskMutation,
  useDeleteIssueTaskMutation,
  useUpdateIssueTaskMutation,
} from "../../hooks/use-issue-task-mutations";

export interface IssueTasksSectionProps {
  issueUuid: string;
  tasks: IssueTaskRead[];
}

/**
 * "Task lines" card (Figma 3267:72383) — the last card of the main column,
 * filling whatever height the column has left. A thin adapter wiring the Issue
 * task mutations to the shared checklist table.
 *
 * Interactive in both page modes: task lines are child records with their own
 * endpoints, so nothing here rides on the page's Save. Delete is a data
 * deletion, so it goes through a confirm dialog owned HERE — the shared table
 * only reports the click.
 */
export function IssueTasksSection({ issueUuid, tasks }: IssueTasksSectionProps) {
  const createTask = useCreateIssueTaskMutation(issueUuid);
  const updateTask = useUpdateIssueTaskMutation(issueUuid);
  const deleteTask = useDeleteIssueTaskMutation(issueUuid);
  const canUpdate = useCan(PERMISSIONS.ISSUE_UPDATE);
  const [pendingDeleteUuid, setPendingDeleteUuid] = useState<string | null>(null);

  const handleDelete = () => {
    if (!pendingDeleteUuid) return;
    deleteTask.mutate(pendingDeleteUuid, {
      onSuccess: () => setPendingDeleteUuid(null),
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Failed to delete the task line")),
    });
  };

  return (
    <section className="flex min-h-px flex-1 flex-col bg-surface p-4">
      <TaskChecklistSection
        heading="Task lines"
        addPlaceholder="Add a task line…"
        readOnly={!canUpdate}
        tasks={tasks}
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
        onConfirm={handleDelete}
      />
    </section>
  );
}
