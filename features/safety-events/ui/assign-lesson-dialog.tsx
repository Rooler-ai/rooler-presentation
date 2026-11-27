"use client";

import { useEffect, useId, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { useResetOnCompanyChange, useSingleCompanyId } from "@/shared/tenancy";
import {
  CompanyField,
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  setCompanyChoiceError,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  useCreateTrainingAssignment,
  useTrainingLessonOptions,
} from "../hooks/use-training-assignments";
import {
  LESSON_DELIVERY_OPTIONS,
  assignLessonBody,
  assignLessonDefaults,
  assignLessonFormSchema,
  type AssignLessonFormValues,
} from "../model/training";

/**
 * "Assign a lesson" on Safety › Coaching & training (`training:manage`):
 * driver, lesson (the company's active catalog), how it is given, and
 * optionally the coach, due date and a note — the backend defaults the coach
 * (the coaching owner, else the safety manager) and the due date (+14 days).
 * Lessons are per company, so under several companies the company comes
 * first and pins the lesson list, the pickers and the request.
 */
export function AssignLessonDialog({
  open,
  onOpenChange,
  onAssigned,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The new assignment — the queue opens it. */
  onAssigned?: (assignmentUuid: string) => void;
}) {
  const formId = useId();
  const single = useSingleCompanyId();
  const create = useCreateTrainingAssignment();

  const form = useForm<AssignLessonFormValues>({
    resolver: zodResolver(assignLessonFormSchema),
    defaultValues: assignLessonDefaults(single ?? ""),
  });
  useResetOnCompanyChange(form, ["driver_uuid", "lesson_uuid", "owner_uuid"], "");

  useEffect(() => {
    if (open) form.reset(assignLessonDefaults(single ?? ""));
  }, [open, single, form]);

  const companyUuid = useWatch({ control: form.control, name: "company_uuid" }) || null;
  const lessons = useTrainingLessonOptions(open ? companyUuid : null);
  const lessonOptions = useMemo(
    () =>
      (lessons.data ?? []).map((lesson) => ({
        value: lesson.uuid,
        label: lesson.has_material ? lesson.title : `${lesson.title} (no material yet)`,
      })),
    [lessons.data],
  );
  const pickerParams = useMemo(() => (companyUuid ? { companyUuid } : undefined), [companyUuid]);
  const pending = create.isPending;
  const noCompany = !companyUuid;

  const submit = form.handleSubmit((values) => {
    create.mutate(
      { body: assignLessonBody(values), companyUuid: values.company_uuid },
      {
        onSuccess: (created) => {
          onOpenChange(false);
          onAssigned?.(created.uuid);
        },
        onError: (error) => {
          // The toast (the server's sentence: "already open", "name a coach") comes from the hook.
          setCompanyChoiceError(error, form.setError);
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Assign a lesson"
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Assign"
          pendingLabel="Assigning…"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <CompanyField disabled={pending} />
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            params={pickerParams}
            required
            disabled={pending || noCompany}
          />
          <EditSelectField
            control={form.control}
            name="lesson_uuid"
            label={lessons.isLoading ? "Lesson (loading…)" : "Lesson"}
            options={lessonOptions}
            required
            disabled={pending || noCompany || lessons.isLoading}
          />
          {lessons.isError ? (
            <p className="text-[13px] text-accent-red">The lessons couldn’t be loaded.</p>
          ) : lessons.data && lessonOptions.length === 0 ? (
            <p className="text-[13px] text-label-secondary">
              No lessons in use. Add them in Settings › Safety training.
            </p>
          ) : null}
          <EditSelectField
            control={form.control}
            name="delivery"
            label="How"
            options={LESSON_DELIVERY_OPTIONS}
            required
            disabled={pending}
          />
          <EditEntityField
            control={form.control}
            name="owner_uuid"
            label="Coach"
            entityType="user"
            params={pickerParams}
            disabled={pending || noCompany}
          />
          <p className="-mt-1 text-[13px] text-label-secondary">
            Left empty, the company’s coaching owner coaches, else the safety manager.
          </p>
          <EditDateField control={form.control} name="due_on" label="Due" disabled={pending} />
          <p className="-mt-1 text-[13px] text-label-secondary">Left empty, due in 14 days.</p>
          <EditTextareaField control={form.control} name="note" label="Note" disabled={pending} />
        </form>
      </Form>
    </FormModal>
  );
}
