"use client";

import { useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type {
  ClaimDetailRead,
  ClaimTaskRead,
  ClaimTaskUpdate,
} from "@/shared/api/generated/models";
import {
  EditDateField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useUpdateClaimTask } from "../../hooks/use-claim-task-mutations";
import { claimTaskAction, type RecoveryTaskAction } from "../../lib/claim-tasks";
import { reportWriteError } from "../../lib/write-errors";
import { claimTaskSchema, type ClaimTaskValues } from "../../model/schemas";
import { FormErrors } from "../primitives";
import { TEMPLATE_KINDS, TemplateTaskCard, type OpenForm } from "../stage/task-card";
import { ClaimTaskActionDialog } from "./claim-task-action-dialog";

/**
 * A board card's task. A stage's own task (a payment, a driver charge, the
 * outcome) shows its records and the form that records them — the dialog's
 * Close is the only close (the card hides its button while the form is open); a task completed
 * by a form (an estimate, the 370.3 checks, the OSHA log…) shows that form;
 * any other task edits its name, description and due date. The board
 * remounts it per task.
 */
export function ClaimTaskDialog({
  claim,
  task,
  open,
  onOpenChange,
  canEdit,
  openForm,
  setOpenForm,
  onOpenRecovery,
}: {
  claim: ClaimDetailRead;
  task: ClaimTaskRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canEdit: boolean;
  /** A template task's open inline form ("Note the outcome" opens the outcome's). */
  openForm: OpenForm;
  setOpenForm: (form: OpenForm) => void;
  /** Opens an action of the Recovery demand card (FRONTEND-320 #16). */
  onOpenRecovery?: (action: RecoveryTaskAction) => void;
}) {
  if (!task) return null;
  if (TEMPLATE_KINDS.has(task.kind ?? "")) {
    return (
      <FormModal open={open} onOpenChange={onOpenChange} title={task.title} size="md">
        <ul>
          <TemplateTaskCard
            task={task}
            claim={claim}
            openForm={openForm}
            setOpenForm={setOpenForm}
            readOnly={!canEdit}
            onLeave={() => onOpenChange(false)}
          />
        </ul>
      </FormModal>
    );
  }
  const action = claimTaskAction(task);
  if (action && (action.type !== "recovery" || onOpenRecovery)) {
    return (
      <ClaimTaskActionDialog
        claim={claim}
        task={task}
        action={action}
        open={open}
        onOpenChange={onOpenChange}
        canEdit={canEdit}
        onOpenRecovery={onOpenRecovery}
      />
    );
  }
  return (
    <TaskEditDialog
      claimUuid={claim.uuid}
      task={task}
      open={open}
      onOpenChange={onOpenChange}
      canEdit={canEdit}
    />
  );
}

/** What the form changed, as a PATCH body; `{}` when nothing did. */
const taskChanges = (task: ClaimTaskRead, values: ClaimTaskValues): ClaimTaskUpdate => {
  const changes: ClaimTaskUpdate = {};
  const title = values.title.trim();
  if (title !== task.title) changes.title = title;
  const note = values.note.trim() || null;
  if (note !== (task.note?.trim() || null)) changes.note = note;
  const due = values.due_date || null;
  if (due !== (task.due_date ?? null)) changes.due_date = due;
  return changes;
};

function TaskEditDialog({
  claimUuid,
  task,
  open,
  onOpenChange,
  canEdit,
}: {
  claimUuid: string;
  task: ClaimTaskRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canEdit: boolean;
}) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const save = useUpdateClaimTask(claimUuid);
  const form = useForm<ClaimTaskValues>({
    resolver: zodResolver(claimTaskSchema),
    defaultValues: {
      title: task.title,
      note: task.note ?? "",
      due_date: task.due_date ?? "",
      assignee_uuid: task.assignee?.uuid ?? "",
    },
  });

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      const changes = taskChanges(task, values);
      if (Object.keys(changes).length === 0) {
        onOpenChange(false);
        return;
      }
      save.mutate(
        { taskUuid: task.uuid, body: changes },
        {
          onSuccess: () => {
            showSuccessToast("Task saved");
            onOpenChange(false);
          },
          onError: (e) => reportWriteError(e, "Couldn't save the task", setError),
        },
      );
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!save.isPending) onOpenChange(next);
      }}
      title="Task"
      keepOnOutsidePress={canEdit}
      footer={
        canEdit ? (
          <FormModalFooter
            formId={formId}
            onCancel={() => onOpenChange(false)}
            isPending={save.isPending}
          />
        ) : undefined
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditTextField
            control={form.control}
            name="title"
            label="Title"
            required
            disabled={!canEdit}
          />
          <EditTextareaField
            control={form.control}
            name="note"
            label="Description"
            disabled={!canEdit}
          />
          <EditDateField
            control={form.control}
            name="due_date"
            label="Due date"
            disabled={!canEdit}
          />
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}
