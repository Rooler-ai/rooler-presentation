"use client";

import { useState } from "react";

import type { TaskColumnRead, TaskRead, TaskUpdate } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog } from "@/shared/ui";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconBuilding07 } from "@/shared/ui/icons";
import { KanbanCardDialog, KanbanCardDialogSpinner } from "@/shared/ui/kanban-card-dialog";

import { useDeleteTaskMutation, useTaskQuery, useUpdateTaskMutation } from "../hooks";
import { TaskDetails, type TaskTextField } from "./task-details";
import { TaskMenuItems, useHasTaskMenu } from "./task-menu-items";

/** A chip beside the card's number in the title row: who sees it, whether it is archived. */
const titleChipClass =
  "flex h-6 max-w-40 min-w-0 items-center gap-1 rounded-lg border border-line px-1.5 text-xs font-medium text-label-secondary";

export interface TaskDialogProps {
  /** The open card; `null` keeps the dialog closed. */
  taskUuid: string | null;
  /** The board's copy of it, shown at once while the full card loads. */
  listTask?: TaskRead;
  /** The board's columns, for Status. */
  columns: readonly TaskColumnRead[];
  /** Moves the card to the bottom of a column (the board's own move, so its cache follows). */
  onMoveToColumn: (task: TaskRead, column: TaskColumnRead) => void;
  onClose: () => void;
}

/**
 * A card's dialog (the shared `KanbanCardDialog`), opened from the board or a `?task=` link: what it is, where
 * it stands and what happened to it. There is no separate edit form — with
 * `task:update` everything changes where it stands (see `TaskDetails`), and
 * the "…" at the footer's left sends it to another department (which, unlike the
 * rail's Department, restarts its escalation clock) or archives it; `task:delete`
 * adds Delete there, behind a confirm.
 *
 * Nothing here needs confirming, so the footer's Cancel only closes the dialog,
 * as "Close", Escape and a press outside do. Only while the title or the
 * description is open in its editor does a press outside leave it open, and
 * Escape cancel that edit instead — so what is being typed is never lost to either.
 */
export function TaskDialog({
  taskUuid,
  listTask,
  columns,
  onMoveToColumn,
  onClose,
}: TaskDialogProps) {
  const canUpdate = useCan(PERMISSIONS.TASK_UPDATE);
  const deleteTask = useDeleteTaskMutation();
  /* The card this dialog has just deleted. Its queries go off in the very render
     the delete succeeds in — before the URL lets go of `?task=` — so nothing
     refetches a card that is gone (a 404 for it and for its timeline). */
  const justDeleted = deleteTask.isSuccess && deleteTask.variables === taskUuid;
  const openUuid = justDeleted ? null : taskUuid;
  const taskQuery = useTaskQuery(openUuid);
  const updateTask = useUpdateTaskMutation();

  const task = openUuid ? (taskQuery.data ?? listTask) : undefined;
  /* The text open in its editor, and the card it belongs to — another card
     opened in the same dialog starts with nothing being edited. */
  const [editing, setEditing] = useState<{ uuid: string; field: TaskTextField } | null>(null);
  const editingText = task && editing?.uuid === task.uuid ? editing.field : null;
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const close = () => {
    setEditing(null);
    setConfirmingDelete(false);
    onClose();
  };

  const update = (payload: TaskUpdate, shown?: Partial<TaskRead>) => {
    if (task) updateTask.mutate({ taskUuid: task.uuid, payload, shown });
  };

  const confirmDelete = () => {
    if (!task) return;
    deleteTask.mutate(task.uuid, { onSuccess: close });
  };

  const hasMenu = useHasTaskMenu();

  return (
    <>
      <KanbanCardDialog
        open={Boolean(openUuid)}
        onClose={close}
        loaded={Boolean(task)}
        // The card's number names the dialog; its title leads the body.
        title={task?.reference ?? "Task"}
        titleAddon={
          task ? (
            <>
              <span className={titleChipClass}>
                <IconBuilding07 className="size-3.5 shrink-0" aria-hidden />
                {/* The card's department; none = a card for everyone (the rail's own word). */}
                <span className="truncate">{task.department?.name ?? "Everyone"}</span>
              </span>
              {task.is_archived ? <span className={titleChipClass}>Archived</span> : null}
            </>
          ) : null
        }
        menu={
          task && hasMenu ? (
            <TaskMenuItems task={task} onDelete={() => setConfirmingDelete(true)} />
          ) : undefined
        }
        // Text being typed is not lost to a stray click, and Escape cancels that
        // edit rather than closing the card.
        keepOnOutsidePress={editingText !== null}
        onEscapeKeyDown={
          editingText !== null
            ? (event) => {
                event.preventDefault();
                setEditing(null);
              }
            : undefined
        }
      >
        {task ? (
          <TaskDetails
            task={task}
            columns={columns}
            canUpdate={canUpdate}
            editingText={editingText}
            onEditingTextChange={(field) => setEditing(field ? { uuid: task.uuid, field } : null)}
            onMoveToColumn={(column) => onMoveToColumn(task, column)}
            onUpdate={update}
          />
        ) : taskQuery.isError ? (
          <CompactErrorFallback
            message="Could not open the task — it may have been deleted, or you do not have access to it."
            onRetry={() => void taskQuery.refetch()}
          />
        ) : (
          <KanbanCardDialogSpinner />
        )}
      </KanbanCardDialog>
      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title="Delete this task?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteTask.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
