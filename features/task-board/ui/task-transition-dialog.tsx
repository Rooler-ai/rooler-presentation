"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { taskTransitionFormSchema, type TaskTransitionFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  extraFieldKeys,
  requiredFieldErrors,
  stepFieldInput,
  transitionFormDefaults,
} from "../model";

export interface TaskTransitionDialogProps {
  open: boolean;
  /** The transition's or the step's own label — "Dismiss", "Certify the inspection". */
  title: string;
  /** What the backend said is needed ("Pick a reason to dismiss"), over the fields. */
  description?: string;
  /** The fields to collect — the backend's `requires`. Each one must be filled. */
  requires: readonly string[];
  /** A `call_action` step's endpoint path — tells same-named fields apart (a test's `status`). */
  actionPath?: string | null;
  /** Also offer an optional note when `requires` does not ask for one (a transition does). */
  offerNote?: boolean;
  submitLabel: string;
  /** The toast for a failure that is not a field's. */
  failureMessage: string;
  /** Sends the values; a rejection is shown on the form (field errors) or as a toast. */
  submit: (values: TaskTransitionFormValues) => Promise<unknown>;
  /** The write went through — close. */
  onDone: () => void;
  /** Cancel, Close or Escape — nothing was sent (a drag's caller puts the card back). */
  onCancel: () => void;
}

/**
 * The form a typed task's transition (or a `call_action` next step) asks for
 * before it runs: built from `requires` — the reason and the note in boxes of
 * their own, a driver as a picker, a known yes / no or done / not done
 * as a choice (`stepFieldInput`), any other key a text field. Opened by a drag that needs it, by a
 * transition button in the card's dialog ("Dismiss") and by a step's action.
 * A 422 from the backend lands on the field it names, anything else is a toast.
 */
export function TaskTransitionDialog({
  open,
  title,
  description,
  requires,
  actionPath,
  offerNote = false,
  submitLabel,
  failureMessage,
  submit,
  onDone,
  onCancel,
}: TaskTransitionDialogProps) {
  const formId = useId();
  const form = useForm<TaskTransitionFormValues>({
    resolver: zodResolver(taskTransitionFormSchema),
    defaultValues: transitionFormDefaults(requires),
  });

  // Every open starts empty, for the fields this transition asks for.
  const requiresKey = requires.join("\u0000");
  useEffect(() => {
    if (open) form.reset(transitionFormDefaults(requiresKey ? requiresKey.split("\u0000") : []));
  }, [open, requiresKey, form]);

  const pending = form.formState.isSubmitting;
  const asksReason = requires.includes("reason");
  const asksNote = requires.includes("note");
  const extraKeys = extraFieldKeys(requires);
  const rootError = form.formState.errors.root?.server?.message;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await submit(values);
      onDone();
    } catch (error) {
      const fieldErrors = requiredFieldErrors(error, requires);
      if (!fieldErrors) {
        showApiErrorToast(error, failureMessage);
        return;
      }
      for (const { field, message } of fieldErrors) {
        if (field === "reason" || field === "note") {
          form.setError(field, { message }, { shouldFocus: true });
        } else if (extraKeys.includes(field)) {
          form.setError(`fields.${field}`, { message }, { shouldFocus: true });
        } else {
          form.setError("root.server", { message });
        }
      }
    }
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onCancel();
      }}
      title={title}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={onCancel}
          submitLabel={submitLabel}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-3"
          noValidate
        >
          {description ? <p className="text-sm text-label-secondary">{description}</p> : null}
          {asksReason ? (
            <EditTextareaField
              control={form.control}
              name="reason"
              label="Reason"
              placeholder="Why — it is kept on the task"
              disabled={pending}
            />
          ) : null}
          {extraKeys.map((key) => {
            const input = stepFieldInput(key, actionPath);
            const name = `fields.${key}` as const;
            switch (input.kind) {
              case "driver":
                return (
                  <EditEntityField
                    key={key}
                    control={form.control}
                    name={name}
                    label={input.label}
                    entityType="driver"
                    required
                    disabled={pending}
                  />
                );
              case "choice":
                return (
                  <EditSelectField
                    key={key}
                    control={form.control}
                    name={name}
                    label={input.label}
                    options={input.options}
                    required
                    disabled={pending}
                  />
                );
              case "date":
                return (
                  <EditDateField
                    key={key}
                    control={form.control}
                    name={name}
                    label={input.label}
                    required
                    disabled={pending}
                  />
                );
              case "long_text":
                return (
                  <EditTextareaField
                    key={key}
                    control={form.control}
                    name={name}
                    label={input.label}
                    disabled={pending}
                  />
                );
              default:
                return (
                  <EditTextField
                    key={key}
                    control={form.control}
                    name={name}
                    label={input.label}
                    required
                    disabled={pending}
                  />
                );
            }
          })}
          {asksNote || offerNote ? (
            <EditTextareaField
              control={form.control}
              name="note"
              label={asksNote ? "Note" : "Note (optional)"}
              placeholder="Anything worth keeping with it"
              disabled={pending}
            />
          ) : null}
          {rootError ? (
            <p role="alert" className="text-sm text-accent-red">
              {rootError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
