"use client";

import { useState } from "react";

import type { TaskColumnRead, TaskRead } from "@/shared/api/generated/models";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

import { useCreateTaskMutation } from "../hooks";
import type { NewTaskDefaults } from "../model";
import { TASK_DIALOG_MOTION, TASK_DIALOG_OVERLAY_MOTION } from "./dialog-motion";
import { TaskForm } from "./task-form";

const CREATE_FORM_ID = "task-board-task-create-form";

export interface TaskCreateDialogProps {
  /** Where the card was asked for; `null` keeps the dialog closed. */
  defaults: NewTaskDefaults | null;
  columns: readonly TaskColumnRead[];
  /** The card as the server made it — after the dialog has closed. */
  onCreated?: (task: TaskRead) => void;
  onClose: () => void;
}

/**
 * "New task": the whole card form — title, description, status, priority,
 * dates, department, labels, assignees — opened from the
 * toolbar or from a column's "Create" (which sets Status). A press outside
 * does not close it, so what was typed is never lost to a stray click;
 * Cancel, "Close" and Escape do. It stays open if the create fails.
 */
export function TaskCreateDialog({ defaults, columns, onCreated, onClose }: TaskCreateDialogProps) {
  const createTask = useCreateTaskMutation();
  const isPending = createTask.isPending;
  // Create waits for a valid form: a title, and dates in order (the form reports it).
  const [canCreate, setCanCreate] = useState(false);

  return (
    <FormModal
      open={defaults !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
      title="New task"
      size="lg"
      contentClassName={TASK_DIALOG_MOTION}
      overlayClassName={TASK_DIALOG_OVERLAY_MOTION}
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 w-25 rounded-xl"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={CREATE_FORM_ID}
            className="h-9 w-25 rounded-xl"
            disabled={isPending || !canCreate}
          >
            {isPending ? <Spinner className="size-4" /> : "Create"}
          </Button>
        </>
      }
    >
      {/* Mounted with the dialog, so every opening starts from a blank card. */}
      {defaults ? (
        <TaskForm
          formId={CREATE_FORM_ID}
          defaults={defaults}
          columns={columns}
          onValidityChange={setCanCreate}
          onCreate={(body) =>
            createTask.mutate(body, {
              onSuccess: (task) => {
                onClose();
                onCreated?.(task);
              },
            })
          }
        />
      ) : null}
    </FormModal>
  );
}
