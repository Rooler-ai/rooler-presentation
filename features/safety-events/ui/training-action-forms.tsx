"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import type { TrainingAssignmentRead } from "@/shared/api/generated/models";
import { DateTimeField, EditSelectField, EditTextField, EditTextareaField } from "@/shared/ui";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";

import {
  useExcuseTraining,
  useRecordTrainingResult,
  useUpdateTrainingAssignment,
} from "../hooks/use-training-assignments";
import {
  EXCUSE_REASON_OPTIONS,
  LESSON_DELIVERY_OPTIONS,
  RESULT_DELIVERY_OPTIONS,
  RESULT_OUTCOME_OPTIONS,
  trainingExcuseBody,
  trainingExcuseFormSchema,
  trainingResultBody,
  trainingResultDefaults,
  trainingResultFormSchema,
  trainingScheduleBody,
  trainingScheduleDefaults,
  trainingScheduleFormSchema,
  type TrainingExcuseFormValues,
  type TrainingResultFormValues,
  type TrainingScheduleFormValues,
} from "../model/training";

/** What every lesson action form gets from the assignment dialog. */
interface ActionFormProps {
  formId: string;
  assignment: TrainingAssignmentRead;
  /** The write went through — back to the assignment. */
  onDone: () => void;
  /** Reports the write's pending state to the dialog's footer. */
  onPendingChange: (pending: boolean) => void;
}

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, 3);

/**
 * Record the result (`POST …/result`): a call or in-person lesson (a score is
 * optional — without one, "done, passed" or "needs another session"), or an
 * outside quiz's score (`driver_app`). The toast says what follows: passed,
 * one more try in the app, or a coach call.
 */
export function TrainingResultForm({
  formId,
  assignment,
  onDone,
  onPendingChange,
}: ActionFormProps) {
  const record = useRecordTrainingResult(assignment.uuid);
  const form = useForm<TrainingResultFormValues>({
    resolver: zodResolver(trainingResultFormSchema),
    defaultValues: trainingResultDefaults(assignment),
  });
  const score = useWatch({ control: form.control, name: "score" });

  useEffect(() => onPendingChange(record.isPending), [record.isPending, onPendingChange]);

  const submit = form.handleSubmit((values) => {
    record.mutate(trainingResultBody(values), { onSuccess: onDone });
  });

  return (
    <Form {...form}>
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
        <EditSelectField
          control={form.control}
          name="delivery"
          label="What happened"
          options={RESULT_DELIVERY_OPTIONS}
          required
          disabled={record.isPending}
        />
        <EditTextField
          control={form.control}
          name="score"
          label={
            assignment.pass_mark !== null && assignment.pass_mark !== undefined
              ? `Score (pass ${assignment.pass_mark})`
              : "Score"
          }
          inputMode="numeric"
          sanitize={digitsOnly}
          disabled={record.isPending}
        />
        {score.trim() === "" ? (
          <EditSelectField
            control={form.control}
            name="outcome"
            label="How did it go"
            options={RESULT_OUTCOME_OPTIONS}
            required
            disabled={record.isPending}
          />
        ) : null}
        <EditTextareaField
          control={form.control}
          name="note"
          label="Note"
          disabled={record.isPending}
        />
      </form>
    </Form>
  );
}

/** Excuse (`POST …/excuse`): a reason, and a note for "Other". Closes the lesson. */
export function TrainingExcuseForm({
  formId,
  assignment,
  onDone,
  onPendingChange,
}: ActionFormProps) {
  const excuse = useExcuseTraining(assignment.uuid);
  const form = useForm<TrainingExcuseFormValues>({
    resolver: zodResolver(trainingExcuseFormSchema),
    defaultValues: { reason: "not_needed", note: "" },
  });

  useEffect(() => onPendingChange(excuse.isPending), [excuse.isPending, onPendingChange]);

  const submit = form.handleSubmit((values) => {
    excuse.mutate(trainingExcuseBody(values), { onSuccess: onDone });
  });

  return (
    <Form {...form}>
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
        <p className="text-sm text-label-secondary">
          The lesson closes without being done. It stays in the driver’s history.
        </p>
        <EditSelectField
          control={form.control}
          name="reason"
          label="Reason"
          options={EXCUSE_REASON_OPTIONS}
          required
          disabled={excuse.isPending}
        />
        <EditTextareaField
          control={form.control}
          name="note"
          label="Note"
          disabled={excuse.isPending}
        />
      </form>
    </Form>
  );
}

/**
 * Schedule (`PATCH` `scheduled_at` / `delivery`): a booked call or session
 * shows the lesson as Scheduled; clearing the time puts it back to To do.
 */
export function TrainingScheduleForm({
  formId,
  assignment,
  onDone,
  onPendingChange,
}: ActionFormProps) {
  const update = useUpdateTrainingAssignment(assignment.uuid, "Schedule saved");
  const form = useForm<TrainingScheduleFormValues>({
    resolver: zodResolver(trainingScheduleFormSchema),
    defaultValues: trainingScheduleDefaults(assignment),
  });

  useEffect(() => onPendingChange(update.isPending), [update.isPending, onPendingChange]);

  const submit = form.handleSubmit((values) => {
    const body = trainingScheduleBody(values, assignment);
    if (!body) {
      onDone();
      return;
    }
    update.mutate(body, { onSuccess: onDone });
  });

  return (
    <Form {...form}>
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
        <EditSelectField
          control={form.control}
          name="delivery"
          label="How"
          options={LESSON_DELIVERY_OPTIONS}
          required
          disabled={update.isPending}
        />
        <FormField
          control={form.control}
          name="scheduledAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Booked for</FormLabel>
              <FormControl>
                <DateTimeField
                  value={field.value}
                  onChange={field.onChange}
                  disabled={update.isPending}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <p className="text-[13px] text-label-secondary">
          Clear the date to take the booking off; the lesson goes back to To do.
        </p>
      </form>
    </Form>
  );
}
