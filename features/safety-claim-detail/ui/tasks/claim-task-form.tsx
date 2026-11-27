"use client";

import { useEffect, useId } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useCreateClaimTask } from "../../hooks/use-claim-task-mutations";
import { claimTaskSchema, type ClaimTaskValues } from "../../model/schemas";

const EMPTY: ClaimTaskValues = { title: "", note: "", due_date: "", assignee_uuid: "" };

/**
 * "Add task": a dialog with the task's name, description, due date and
 * assignee, saved into the viewed stage as a To do task.
 */
export function ClaimTaskCreateDialog({
  claimUuid,
  stageUuid,
  displayOrder,
  open,
  onOpenChange,
}: {
  claimUuid: string;
  stageUuid: string;
  displayOrder: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const create = useCreateClaimTask(claimUuid);
  const form = useForm<ClaimTaskValues>({
    resolver: zodResolver(claimTaskSchema),
    defaultValues: EMPTY,
  });

  // A fresh form each time it opens.
  useEffect(() => {
    if (open) form.reset(EMPTY);
  }, [open, form]);

  const submit = form.handleSubmit((values) => {
    create.mutate(
      {
        body: {
          title: values.title.trim(),
          note: values.note.trim() || null,
          due_date: values.due_date || null,
          assignee_uuid: values.assignee_uuid || null,
          stage_uuid: stageUuid,
          display_order: displayOrder,
        },
      },
      {
        onSuccess: () => onOpenChange(false),
        onError: (error) => showApiErrorToast(error, "Couldn't add the task"),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!create.isPending) onOpenChange(next);
      }}
      title="Add task"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Add task"
          pendingLabel="Adding…"
          isPending={create.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditTextField control={form.control} name="title" label="Title" required />
          <EditTextareaField control={form.control} name="note" label="Description" />
          <EditFieldRow>
            <EditDateField control={form.control} name="due_date" label="Due date" />
            <EditEntityField
              control={form.control}
              name="assignee_uuid"
              label="Assignee"
              entityType="user"
            />
          </EditFieldRow>
        </form>
      </Form>
    </FormModal>
  );
}
