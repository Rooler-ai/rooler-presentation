"use client";

import type { GeneralIssueTaskRead, TaskStatus } from "@/shared/api/generated/models";
import { KanbanView, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useUpdateGeneralIssueTaskMutation } from "../../hooks";
import { formatGeneralIssueDate } from "../../lib/format";
import { GENERAL_ISSUE_TASK_STATUS_COLUMNS } from "../../model";

const dash = (v: string | null | undefined) => (v && v.trim() !== "" ? v : "—");

export interface GeneralIssueTasksKanbanProps {
  issueUuid: string;
  tasks: GeneralIssueTaskRead[];
  /** Open the shared details/edit modal for a task (card click). */
  onOpen: (task: GeneralIssueTaskRead) => void;
  /** RBAC — `general_issue:update`; without it a drop is not persisted. */
  canUpdate: boolean;
}

/**
 * Kanban board for an issue's tasks — columns by `status`, drag-and-drop persists
 * the new status via PATCH. Reuses the shared, generic {@link KanbanView}; a card
 * click opens the same details/edit modal as the Table view.
 */
export function GeneralIssueTasksKanban({
  issueUuid,
  tasks,
  onOpen,
  canUpdate,
}: GeneralIssueTasksKanbanProps) {
  const updateTask = useUpdateGeneralIssueTaskMutation(issueUuid);

  const handleMove = (taskUuid: string, toStatus: string) =>
    // The promise goes back to the board: a refused save puts the card back.
    updateTask.mutateAsync(
      { taskUuid, payload: { status: toStatus as TaskStatus } },
      {
        onSuccess: () => showSuccessToast("Task updated."),
        onError: (err) => showErrorToast(getErrorMessage(err)),
      },
    );

  return (
    <KanbanView<GeneralIssueTaskRead>
      className="min-h-[420px]"
      columns={GENERAL_ISSUE_TASK_STATUS_COLUMNS}
      items={tasks}
      getId={(t) => t.uuid}
      getColumn={(t) => t.status}
      onItemMove={handleMove}
      disabled={!canUpdate}
      renderCard={(t) => <TaskCard task={t} onOpen={onOpen} />}
    />
  );
}

function TaskCard({
  task,
  onOpen,
}: {
  task: GeneralIssueTaskRead;
  onOpen: (task: GeneralIssueTaskRead) => void;
}) {
  return (
    <div className="flex w-full flex-col gap-1.5" onClick={() => onOpen(task)}>
      <p className="line-clamp-2 text-sm font-medium">{dash(task.title)}</p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        <span>{dash(task.assignee?.full_name)}</span>
        <span>Due {formatGeneralIssueDate(task.due_date)}</span>
        <span className="tabular-nums">Order {task.display_order}</span>
      </div>

      {task.note?.trim() ? (
        <p className="line-clamp-2 text-xs text-muted-foreground/80">{task.note}</p>
      ) : null}
    </div>
  );
}
